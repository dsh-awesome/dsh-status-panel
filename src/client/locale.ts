import { meta as enMeta } from '../../locale/en.json';
import { meta as zhMeta } from '../../locale/zh.json';

const zh = {
  title: zhMeta.title,
  loading: '加载中…',
  offline: '正在重新连接 DSH…',
  range: '时间范围',
  span: (range: number) => (range < 3_600_000 ? `${range / 60_000} 分钟` : `${range / 3_600_000} 小时`),
  unavailable: '暂无数据',
  high: '偏高',
  critical: '过高',

  cpu: 'CPU',
  cores: (count: number) => `${count} 核`,
  loadAverage: '平均负载',
  temperature: '温度',
  perCore: '各核心使用率',
  core: (index: number, value: string) => `核心 ${index} · ${value}`,

  memory: '内存',
  used: '已用',
  cached: '缓存',
  free: '空闲',
  swap: '交换空间',

  disk: '磁盘',

  network: '网络',
  download: '下载',
  upload: '上传',
  noNetwork: '暂无可用网络接口',

  processes: '进程',
  processCount: (total: number, running: number) => `共 ${total} 个，${running} 个运行中`,
  topCpu: 'CPU 占用',
  topMemory: '内存占用',

  system: '系统信息',
  os: '操作系统',
  kernel: '内核',
  model: '设备',
  processor: '处理器',
  uptime: '已运行',
  battery: '电池',
  charging: '充电中',
  plugged: '已接电源',
  onBattery: '使用电池',
  remaining: (time: string) => `剩余 ${time}`,
  host: 'DSH 进程',
  hostDetail: (pid: number, memory: string, time: string) => `PID ${pid} · ${memory} · 已运行 ${time}`,

  ago: (seconds: number) =>
    seconds < 1 ? '刚刚' : seconds < 60 ? `${seconds} 秒前` : `${Math.round(seconds / 60)} 分钟前`,
  trend: (label: string, span: string, value: string) => `${label}，最近 ${span}，当前 ${value}`,
  duration: (days: number, hours: number, minutes: number) =>
    days ? `${days} 天 ${hours} 小时` : hours ? `${hours} 小时 ${minutes} 分钟` : `${minutes} 分钟`,
};

const en: typeof zh = {
  title: enMeta.title,
  loading: 'Loading…',
  offline: 'Reconnecting to DSH…',
  range: 'Time range',
  span: (range) => (range < 3_600_000 ? `${range / 60_000} min` : `${range / 3_600_000} h`),
  unavailable: 'No data available',
  high: 'High',
  critical: 'Critical',

  cpu: 'CPU',
  cores: (count) => (count === 1 ? '1 core' : `${count} cores`),
  loadAverage: 'Load average',
  temperature: 'Temperature',
  perCore: 'Usage per core',
  core: (index, value) => `Core ${index} · ${value}`,

  memory: 'Memory',
  used: 'Used',
  cached: 'Cached',
  free: 'Free',
  swap: 'Swap',

  disk: 'Disk',

  network: 'Network',
  download: 'Download',
  upload: 'Upload',
  noNetwork: 'No active interfaces',

  processes: 'Processes',
  processCount: (total, running) => `${total} total, ${running} running`,
  topCpu: 'By CPU',
  topMemory: 'By memory',

  system: 'System details',
  os: 'Operating system',
  kernel: 'Kernel',
  model: 'Device',
  processor: 'Processor',
  uptime: 'Uptime',
  battery: 'Battery',
  charging: 'Charging',
  plugged: 'Plugged in',
  onBattery: 'On battery',
  remaining: (time) => `${time} left`,
  host: 'DSH process',
  hostDetail: (pid, memory, time) => `PID ${pid} · ${memory} · up ${time}`,

  ago: (seconds) => (seconds < 1 ? 'Now' : seconds < 60 ? `${seconds}s ago` : `${Math.round(seconds / 60)}m ago`),
  trend: (label, span, value) => `${label}, last ${span}, now ${value}`,
  duration: (days, hours, minutes) => (days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`),
};

export const text = (document.documentElement.lang || navigator.language).startsWith('zh') ? zh : en;
