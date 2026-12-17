import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { freemem, totalmem } from 'node:os';
import { promisify } from 'node:util';
import { mem, networkStats, type Systeminformation } from 'systeminformation';

import { topCount, type MemoryStatus, type ProcessRow, type ProcessStatus, type Volume } from '../shared';

export interface Counters {
  received: number;
  sent: number;
}

const exec = promisify(execFile);

async function run(file: string, args: string[] = []) {
  const { stdout } = await exec(file, args, { timeout: 2000 });
  return stdout;
}

// Exclude reclaimable pages from macOS memory usage.
export function parseVmStat(text: string) {
  const pageSize = Number(/page size of (\d+) bytes/.exec(text)?.[1] ?? 4096);
  const pages = (label: string) => Number(new RegExp(label + ':\\s+(\\d+)').exec(text)?.[1] ?? 0);
  const used =
    pages('Anonymous pages') -
    pages('Pages purgeable') +
    pages('Pages wired down') +
    pages('Pages occupied by compressor');
  return Math.max(0, used) * pageSize;
}

const scale: Record<string, number> = { K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 };

export function parseSwapUsage(text: string) {
  const size = (label: string) => {
    const match = new RegExp(label + ' = ([\\d.,]+)([KMGT])').exec(text);
    return match ? Number(match[1].replace(',', '.')) * scale[match[2]] : 0;
  };
  return { swapTotal: size('total'), swapUsed: size('used') };
}

export function parseMeminfo(text: string): MemoryStatus {
  const size = (label: string) => Number(new RegExp('^' + label + ':\\s+(\\d+) kB', 'm').exec(text)?.[1] ?? 0) * 1024;
  const total = size('MemTotal');
  const free = size('MemFree');
  const available = Math.min(total, Math.max(free, size('MemAvailable')));
  const swapTotal = size('SwapTotal');
  return {
    total,
    used: total - available,
    cached: available - free,
    free,
    swapTotal,
    swapUsed: Math.max(0, swapTotal - size('SwapFree')),
  };
}

export function parseNetstat(text: string) {
  const counters = new Map<string, Counters>();
  for (const line of text.split('\n')) {
    const columns = line.trim().split(/\s+/);
    if (!columns[2]?.startsWith('<Link#') || columns.length < 10) continue;
    // Link rows can omit the hardware address. Count columns from the end.
    const received = Number(columns.at(-5));
    const sent = Number(columns.at(-2));
    if (!Number.isFinite(received) || !Number.isFinite(sent)) continue;
    counters.set(columns[0].replace(/\*$/, ''), { received, sent });
  }
  return counters;
}

export function parseProcNetDev(text: string) {
  const counters = new Map<string, Counters>();
  for (const line of text.split('\n')) {
    const split = line.indexOf(':');
    if (split < 0) continue;
    const columns = line
      .slice(split + 1)
      .trim()
      .split(/\s+/);
    const received = Number(columns[0]);
    const sent = Number(columns[8]);
    if (!Number.isFinite(received) || !Number.isFinite(sent)) continue;
    counters.set(line.slice(0, split).trim(), { received, sent });
  }
  return counters;
}

export async function readSwap() {
  return parseSwapUsage(await run('/usr/sbin/sysctl', ['-n', 'vm.swapusage']));
}

export async function readMemory(swap?: { swapTotal: number; swapUsed: number }): Promise<MemoryStatus> {
  if (process.platform === 'linux') return parseMeminfo(await readFile('/proc/meminfo', 'utf8'));
  if (process.platform === 'darwin') {
    const total = totalmem();
    const used = Math.min(total, parseVmStat(await run('/usr/bin/vm_stat')));
    const free = Math.min(freemem(), total - used);
    return {
      total,
      used,
      cached: total - used - free,
      free,
      swapTotal: swap?.swapTotal ?? 0,
      swapUsed: swap?.swapUsed ?? 0,
    };
  }
  const data = await mem();
  const free = Math.max(0, Math.min(data.free, data.available));
  const used = Math.max(0, data.total - data.available);
  return {
    total: data.total,
    used,
    cached: Math.max(0, data.total - used - free),
    free,
    swapTotal: data.swaptotal,
    swapUsed: data.swapused,
  };
}

// Read all interfaces in one pass on macOS and Linux.
export async function readCounters(names: string[]) {
  if (process.platform === 'darwin') return parseNetstat(await run('/usr/sbin/netstat', ['-ibn']));
  if (process.platform === 'linux') return parseProcNetDev(await readFile('/proc/net/dev', 'utf8'));
  const rows = names.length ? await networkStats(names.join(',')) : [];
  return new Map<string, Counters>(rows.map((row) => [row.iface, { received: row.rx_bytes, sent: row.tx_bytes }]));
}

const pseudo = new Set(['tmpfs', 'devtmpfs', 'devfs', 'squashfs', 'overlay', 'efivarfs', 'autofs', 'ramfs', 'proc']);
const hidden = ['/System/Volumes/', '/private/var/vm', '/snap/', '/var/lib/docker/', '/dev/', '/sys/'];

export function listVolumes(rows: Systeminformation.FsSizeData[]): Volume[] {
  const byDevice = new Map<string, Volume>();
  for (const row of rows) {
    const type = row.type.toLowerCase();
    if (!(row.size > 0) || pseudo.has(type)) continue;
    if (hidden.some((prefix) => row.mount.startsWith(prefix)) || row.mount.includes('/CoreDevice/')) continue;
    // The macOS system volume is read-only.
    if (row.rw === false && row.mount !== '/') continue;
    // APFS volumes share the container’s free space.
    const shared = type === 'apfs' && row.available >= 0 && row.available <= row.size;
    const used = shared ? row.size - row.available : row.used;
    const volume = { mount: row.mount, device: row.fs, type: row.type, size: row.size, used: Math.max(0, used) };
    const known = byDevice.get(row.fs);
    if (!known || volume.mount.length < known.mount.length) byDevice.set(row.fs, volume);
  }
  return [...byDevice.values()].sort((a, b) => a.mount.localeCompare(b.mount)).slice(0, 12);
}

export function rankProcesses(data: Systeminformation.ProcessesData, platform: string, cores: number): ProcessStatus {
  // `ps` on macOS counts one busy core as 100%; Linux and Windows already divide by every core.
  const scale = platform === 'darwin' ? 1 / Math.max(1, cores) : 1;
  // Never send command line arguments to the client.
  const rows: ProcessRow[] = data.list.map((row) => ({
    pid: row.pid,
    name: row.name,
    cpu: row.cpu * scale,
    memory: row.memRss * 1024,
  }));
  return {
    total: data.all,
    running: data.running,
    byCpu: [...rows].sort((a, b) => b.cpu - a.cpu).slice(0, topCount),
    byMemory: rows.sort((a, b) => b.memory - a.memory).slice(0, topCount),
  };
}
