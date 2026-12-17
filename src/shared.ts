export const name = 'dsh-status-panel';
export const snapshotPath = '/api/dsh-status-panel/snapshot';

export const interval = 2000;
export const historyWindow = 60 * 60_000;
// Processes listed under each ranking.
export const topCount = 5;

export interface Sample {
  time: number;
  cpu?: number;
  memory?: number;
  // Bytes per second on the default interface.
  download?: number;
  upload?: number;
}

export interface SystemStatus {
  hostname: string;
  distro: string;
  release: string;
  kernel: string;
  arch: string;
  model: string;
  // Seconds since the computer started, if available.
  uptime?: number;
}

export interface CpuStatus {
  brand: string;
  cores: number;
  load: number;
  perCore: number[];
  // 1, 5 and 15 minute averages. Windows reports none.
  loadAverage?: [number, number, number];
  // Degrees Celsius, where the platform reports it.
  temperature?: number;
}

// Sizes are in bytes. `used + cached + free` equals `total`.
export interface MemoryStatus {
  total: number;
  used: number;
  cached: number;
  free: number;
  swapTotal: number;
  swapUsed: number;
}

export interface Volume {
  mount: string;
  device: string;
  type: string;
  size: number;
  used: number;
}

export function mainVolume(volumes: Volume[]) {
  return volumes.find((row) => row.mount === '/' || /^C:/i.test(row.mount)) ?? volumes[0];
}

export interface DiskStatus {
  volumes: Volume[];
}

export interface NetworkInterface {
  name: string;
  up: boolean;
  ip4: string;
  ip6: string;
}

export interface ProcessRow {
  pid: number;
  name: string;
  // Share of the whole computer: 100 means every core is busy.
  cpu: number;
  // Resident memory in bytes.
  memory: number;
}

export interface ProcessStatus {
  total: number;
  running: number;
  byCpu: ProcessRow[];
  byMemory: ProcessRow[];
}

export interface BatteryStatus {
  percent: number;
  charging: boolean;
  plugged: boolean;
  // Minutes left on battery.
  remaining?: number;
}

export interface HostStatus {
  pid: number;
  memory: number;
  uptime: number;
}

export interface StatusSummary {
  history: Sample[];
  diskUse?: number;
}

export interface StatusSnapshot extends StatusSummary {
  time: number;
  host: HostStatus;
  system?: SystemStatus;
  cpu?: CpuStatus;
  memory?: MemoryStatus;
  disk?: DiskStatus;
  network?: NetworkInterface[];
  processes?: ProcessStatus;
  battery?: BatteryStatus;
}
