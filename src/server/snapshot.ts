import { hostname, loadavg, uptime } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import {
  battery,
  cpu,
  cpuTemperature,
  currentLoad,
  fsSize,
  fsStats,
  networkInterfaces,
  osInfo,
  processes,
  system,
} from 'systeminformation';

import {
  historySize,
  historyWindow,
  interval,
  mainVolume,
  type BatteryStatus,
  type CpuStatus,
  type DiskStatus,
  type NetworkInterface,
  type ProcessRow,
  type ProcessStatus,
  type Sample,
  type StatusSnapshot,
  type StatusSummary,
  type SystemStatus,
  type Volume,
} from '../shared';
import { cached } from './lib/cache';
import { readCounters, readMemory, readSwap, type Counters } from './lib/counters';
import { listVolumes } from './lib/volumes';

const second = 1000;
const topCount = 8;

interface Traffic extends Counters {
  receiveRate?: number;
  sendRate?: number;
}

function rate(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function createStatus() {
  let primed = false;
  let sampling = false;
  let history: Sample[] = [];
  let previous: { time: number; counters: Map<string, Counters> } | undefined;
  let fullness: number | undefined;

  const readHardware = cached(600 * second, async () => {
    const [os, processor, machine] = await Promise.all([osInfo(), cpu(), system()]);
    return { os, processor, machine };
  });

  const readLoad = cached(second, async () => {
    // Discard the first load average, which covers the entire uptime.
    if (!primed) {
      await currentLoad();
      await delay(250);
      primed = true;
    }
    return currentLoad();
  });

  const readTemperature = cached(5 * second, async () => {
    if (process.platform !== 'linux') return;
    const { main } = await cpuTemperature();
    return typeof main === 'number' && main > 0 ? main : undefined;
  });

  const readSwapUsage = cached(10 * second, async () => (process.platform === 'darwin' ? readSwap() : undefined));
  const readMemoryStatus = cached(second, async () => readMemory(await readSwapUsage()));

  const readVolumes = cached(10 * second, async () => listVolumes(await fsSize()));
  const readDiskRates = cached(second, fsStats);
  const readFullness = cached(30 * second, async () => noteFullness(await readVolumes()));

  function noteFullness(volumes: Volume[] | undefined) {
    const volume = volumes && mainVolume(volumes);
    if (volume && volume.size > 0) fullness = (volume.used / volume.size) * 100;
  }

  const readInterfaces = cached(15 * second, async () => {
    const found = await networkInterfaces();
    const rows = Array.isArray(found) ? found : [found];
    return rows
      .filter((row) => row.default || (!row.internal && (row.ip4 || (row.ip6 && !row.ip6.startsWith('fe80')))))
      .sort((a, b) => Number(b.default) - Number(a.default) || a.iface.localeCompare(b.iface));
  });

  const readTraffic = cached(second, async () => {
    const interfaces = (await readInterfaces()) ?? [];
    const counters = await readCounters(interfaces.map((row) => row.iface));
    const time = performance.now();
    const elapsed = previous ? (time - previous.time) / 1000 : 0;
    const traffic = new Map<string, Traffic>();
    // Ignore intervals spanning a counter reset.
    const pace = (current: number, earlier?: number) =>
      earlier !== undefined && elapsed > 0 && current >= earlier ? (current - earlier) / elapsed : undefined;
    for (const [name, now] of counters) {
      const before = previous?.counters.get(name);
      traffic.set(name, {
        ...now,
        receiveRate: pace(now.received, before?.received),
        sendRate: pace(now.sent, before?.sent),
      });
    }
    previous = { time, counters };
    return traffic;
  });

  const readProcesses = cached(3 * second, async (): Promise<ProcessStatus> => {
    const data = await processes();
    // Never send command line arguments to the client.
    const rows: ProcessRow[] = data.list.map((row) => ({
      pid: row.pid,
      name: row.name,
      cpu: row.cpu,
      memory: row.memRss * 1024,
    }));
    return {
      total: data.all,
      running: data.running,
      sleeping: data.sleeping,
      blocked: data.blocked,
      byCpu: [...rows].sort((a, b) => b.cpu - a.cpu).slice(0, topCount),
      byMemory: rows.sort((a, b) => b.memory - a.memory).slice(0, topCount),
    };
  });

  const readBattery = cached(30 * second, async (): Promise<BatteryStatus | undefined> => {
    const data = await battery();
    if (!data.hasBattery) return;
    return {
      percent: data.percent,
      charging: data.isCharging,
      plugged: data.acConnected,
      remaining: data.timeRemaining && data.timeRemaining > 0 ? data.timeRemaining : undefined,
    };
  });

  const readUptime = cached(second, async () => uptime());

  async function readSystem(): Promise<SystemStatus | undefined> {
    const [hardware, seconds] = await Promise.all([readHardware(), readUptime()]);
    if (!hardware) return;
    const { os, machine } = hardware;
    return {
      hostname: hostname(),
      platform: os.platform,
      distro: os.distro,
      release: os.release,
      kernel: os.kernel,
      arch: os.arch,
      model: [machine.manufacturer, machine.model].filter(Boolean).join(' '),
      uptime: seconds,
    };
  }

  async function readCpu(): Promise<CpuStatus | undefined> {
    const [hardware, load, temperature] = await Promise.all([readHardware(), readLoad(), readTemperature()]);
    if (!load) return;
    const average = loadavg();
    return {
      brand: hardware ? [hardware.processor.manufacturer, hardware.processor.brand].filter(Boolean).join(' ') : '',
      cores: load.cpus.length,
      physicalCores: hardware?.processor.physicalCores ?? load.cpus.length,
      load: load.currentLoad,
      user: load.currentLoadUser,
      system: load.currentLoadSystem,
      perCore: load.cpus.map((core) => core.load),
      loadAverage: average.some(Boolean) ? [average[0], average[1], average[2]] : undefined,
      temperature,
    };
  }

  async function readDisk(): Promise<DiskStatus | undefined> {
    const [volumes, rates] = await Promise.all([readVolumes(), readDiskRates()]);
    if (!volumes) return;
    noteFullness(volumes);
    return { volumes, readRate: rate(rates?.rx_sec), writeRate: rate(rates?.wx_sec) };
  }

  async function readNetwork(): Promise<NetworkInterface[] | undefined> {
    const [interfaces, traffic] = await Promise.all([readInterfaces(), readTraffic()]);
    if (!interfaces) return;
    return interfaces.map((row) => {
      const flow = traffic?.get(row.iface);
      return {
        name: row.iface,
        primary: row.default,
        wireless: row.type === 'wireless',
        // Tunnels report an unknown state while they carry traffic.
        up: row.operstate !== 'down',
        ip4: row.ip4,
        ip6: row.ip6,
        speed: row.speed && row.speed > 0 ? row.speed : undefined,
        rxRate: flow?.receiveRate,
        txRate: flow?.sendRate,
        rxTotal: flow?.received ?? 0,
        txTotal: flow?.sent ?? 0,
      };
    });
  }

  async function sample() {
    if (sampling) return;
    sampling = true;
    try {
      void readFullness();
      const [load, memory, interfaces, traffic] = await Promise.all([
        readLoad(),
        readMemoryStatus(),
        readInterfaces(),
        readTraffic(),
      ]);
      const primary = interfaces?.[0] && traffic?.get(interfaces[0].iface);
      history.push({
        time: Date.now(),
        cpu: load?.currentLoad,
        memory: memory && memory.total > 0 ? (memory.used / memory.total) * 100 : undefined,
        download: primary?.receiveRate,
        upload: primary?.sendRate,
      });
      if (history.length > historySize) history = history.slice(-historySize);
    } finally {
      sampling = false;
    }
  }

  function start() {
    const timer = setInterval(sample, interval);
    timer.unref?.();
    void sample();
    return () => clearInterval(timer);
  }

  function summary(since = 0): StatusSummary {
    const cutoff = Math.max(since, Date.now() - historyWindow);
    return { history: history.filter((row) => row.time > cutoff), diskUse: fullness };
  }

  async function read(since = 0): Promise<StatusSnapshot> {
    const [systemStatus, cpuStatus, memory, disk, network, processStatus, batteryStatus] = await Promise.all([
      readSystem(),
      readCpu(),
      readMemoryStatus(),
      readDisk(),
      readNetwork(),
      readProcesses(),
      readBattery(),
    ]);
    return {
      time: Date.now(),
      host: {
        pid: process.pid,
        memory: process.memoryUsage.rss(),
        uptime: process.uptime(),
        node: process.versions.node,
      },
      system: systemStatus,
      cpu: cpuStatus,
      memory,
      disk,
      network,
      processes: processStatus,
      battery: batteryStatus,
      ...summary(since),
    };
  }

  return { read, summary, start };
}
