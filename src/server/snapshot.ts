import { cpus, hostname, loadavg, uptime } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import {
  battery,
  cpu,
  cpuTemperature,
  currentLoad,
  fsSize,
  networkInterfaces,
  osInfo,
  processes,
  system,
} from 'systeminformation';

import {
  historyWindow,
  interval,
  mainVolume,
  type BatteryStatus,
  type CpuStatus,
  type DiskStatus,
  type NetworkInterface,
  type ProcessStatus,
  type Sample,
  type StatusSnapshot,
  type StatusSummary,
  type SystemStatus,
} from '../shared';
import { listVolumes, rankProcesses, readCounters, readMemory, readSwap, type Counters } from './platform';

const second = 1000;

// Concurrent requests share one read. Slow reads keep the previous value until they finish.
export function cached<T>(ttl: number, load: () => Promise<T>, patience = 1500) {
  let value: T | undefined;
  let loaded = -Infinity;
  let pending: Promise<void> | undefined;

  async function refresh() {
    try {
      value = await load();
    } catch {
      value = undefined;
    } finally {
      loaded = performance.now();
      pending = undefined;
    }
  }

  return async function read(): Promise<T | undefined> {
    if (!pending && performance.now() - loaded >= ttl) pending = Promise.resolve().then(refresh);
    if (pending) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, patience);
      });
      await Promise.race([pending, timeout]);
      clearTimeout(timer);
    }
    return value;
  };
}

export function createStatus() {
  let primed = false;
  let sampling = false;
  const history: Sample[] = [];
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

  const readVolumes = cached(30 * second, async () => {
    const volumes = listVolumes(await fsSize());
    const main = mainVolume(volumes);
    if (main) fullness = (main.used / main.size) * 100;
    return volumes;
  });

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
    const traffic = new Map<string, { receiveRate?: number; sendRate?: number }>();
    // Ignore intervals spanning a counter reset.
    const pace = (current: number, earlier?: number) =>
      earlier !== undefined && elapsed > 0 && current >= earlier ? (current - earlier) / elapsed : undefined;
    for (const [name, now] of counters) {
      const before = previous?.counters.get(name);
      traffic.set(name, {
        receiveRate: pace(now.received, before?.received),
        sendRate: pace(now.sent, before?.sent),
      });
    }
    previous = { time, counters };
    return traffic;
  });

  const readProcesses = cached(
    3 * second,
    async (): Promise<ProcessStatus> => rankProcesses(await processes(), process.platform, cpus().length),
  );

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

  async function readSystem(): Promise<SystemStatus | undefined> {
    const hardware = await readHardware();
    if (!hardware) return;
    const { os, machine } = hardware;
    return {
      hostname: hostname(),
      distro: os.distro,
      release: os.release,
      kernel: os.kernel,
      arch: os.arch,
      model: [machine.manufacturer, machine.model].filter(Boolean).join(' '),
      uptime: uptime(),
    };
  }

  async function readCpu(): Promise<CpuStatus | undefined> {
    const [hardware, load, temperature] = await Promise.all([readHardware(), readLoad(), readTemperature()]);
    if (!load) return;
    const average = loadavg();
    return {
      brand: hardware ? [hardware.processor.manufacturer, hardware.processor.brand].filter(Boolean).join(' ') : '',
      cores: load.cpus.length,
      load: load.currentLoad,
      perCore: load.cpus.map((core) => core.load),
      loadAverage: average.some(Boolean) ? [average[0], average[1], average[2]] : undefined,
      temperature,
    };
  }

  async function readDisk(): Promise<DiskStatus | undefined> {
    const volumes = await readVolumes();
    return volumes && { volumes };
  }

  async function readNetwork(): Promise<NetworkInterface[] | undefined> {
    const interfaces = await readInterfaces();
    return interfaces?.map((row) => ({
      name: row.iface,
      // Tunnels report an unknown state while they carry traffic.
      up: row.operstate !== 'down',
      ip4: row.ip4,
      ip6: row.ip6,
    }));
  }

  async function sample() {
    if (sampling) return;
    sampling = true;
    try {
      void readVolumes();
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
      if (history.length > historyWindow / interval) history.shift();
    } finally {
      sampling = false;
    }
  }

  function start() {
    const timer = setInterval(sample, interval);
    timer.unref();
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
