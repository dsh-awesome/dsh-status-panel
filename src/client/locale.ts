import * as React from 'react';

import { meta as enMeta } from '../../locale/en.json';
import { meta as zhMeta } from '../../locale/zh.json';
import type { ClientContext } from './context';

const zh = {
  title: zhMeta.title,

  common: {
    loading: '加载中…',
    retry: '重试',
    // Same wording as the host's connection indicator, which appends its own animated dots.
    offline: '重新连接中',
    reconnect: '连接中断，正在重试，点击立即重连',
    unavailable: '暂无数据',
    high: '偏高',
    critical: '过高',
  },

  metrics: {
    cpu: 'CPU',
    memory: '内存',
    disk: '磁盘',
    network: '网络',
    download: '下载',
    upload: '上传',
  },

  // Sidebar labels, short enough for two columns in the narrowest sidebar.
  summary: {
    memory: '内存',
    disk: '磁盘',
    network: '网络',
  },

  trend: {
    range: '时间范围',
    span: (range: number) => (range < 3_600_000 ? `${range / 60_000} 分钟` : `${range / 3_600_000} 小时`),
    ago: (seconds: number) =>
      seconds < 1 ? '刚刚' : seconds < 60 ? `${seconds} 秒前` : `${Math.round(seconds / 60)} 分钟前`,
    label: (label: string, span: string, value: string) => `${label}，最近 ${span}，当前 ${value}`,
  },

  cpu: {
    cores: (count: number) => `${count} 核`,
    loadAverage: '平均负载',
    temperature: '温度',
    celsius: (value: number) => `${value} °C`,
    perCore: '各核心使用率',
    core: (index: number, value: string) => `核心 ${index} · ${value}`,
  },

  memory: {
    used: '已用',
    cached: '缓存',
    free: '空闲',
    swap: '交换空间',
  },

  disk: {
    free: (size: string) => `可用 ${size}`,
  },

  network: {
    empty: '暂无可用网络接口',
  },

  processes: {
    title: '进程',
    count: (total: number, running: number) => `共 ${total} 个，${running} 个运行中`,
    topCpu: 'CPU 占用',
    topMemory: '内存占用',
    detail: (name: string, pid: number) => `${name}\nPID ${pid}`,
  },

  system: {
    title: '系统信息',
    os: '操作系统',
    kernel: '内核',
    model: '设备',
    processor: '处理器',
    uptime: (time: string) => `已运行 ${time}`,
    duration: (days: number, hours: number, minutes: number) =>
      days ? `${days} 天 ${hours} 小时` : hours ? `${hours} 小时 ${minutes} 分钟` : `${minutes} 分钟`,
    host: 'DSH 进程',
    hostDetail: (pid: number, memory: string, uptime: string) => `PID ${pid} · ${memory} · ${uptime}`,
  },

  battery: {
    title: '电池',
    charging: '充电中',
    plugged: '已接电源',
    onBattery: '使用电池',
    remaining: (time: string) => `剩余 ${time}`,
  },

  error: '无法连接 DSH，请重试',
};

const en: typeof zh = {
  title: enMeta.title,

  common: {
    loading: 'Loading…',
    retry: 'Retry',
    offline: 'Reconnecting',
    reconnect: 'Reconnecting, reconnect now',
    unavailable: 'No data available',
    high: 'High',
    critical: 'Critical',
  },

  metrics: {
    cpu: 'CPU',
    memory: 'Memory',
    disk: 'Disk',
    network: 'Network',
    download: 'Download',
    upload: 'Upload',
  },

  summary: {
    memory: 'Mem',
    disk: 'Disk',
    network: 'Net',
  },

  trend: {
    range: 'Time range',
    span: (range) => (range < 3_600_000 ? `${range / 60_000} min` : `${range / 3_600_000} h`),
    ago: (seconds) => (seconds < 1 ? 'now' : seconds < 60 ? `${seconds}s ago` : `${Math.round(seconds / 60)}m ago`),
    label: (label, span, value) => `${label}, last ${span}, now ${value}`,
  },

  cpu: {
    cores: (count) => (count === 1 ? '1 core' : `${count} cores`),
    loadAverage: 'Load average',
    temperature: 'Temperature',
    celsius: (value) => `${value} °C`,
    perCore: 'Usage per core',
    core: (index, value) => `Core ${index} · ${value}`,
  },

  memory: {
    used: 'Used',
    cached: 'Cached',
    free: 'Free',
    swap: 'Swap',
  },

  disk: {
    free: (size) => `${size} free`,
  },

  network: {
    empty: 'No active interfaces',
  },

  processes: {
    title: 'Processes',
    count: (total, running) => `${total} total, ${running} running`,
    topCpu: 'By CPU',
    topMemory: 'By memory',
    detail: (name, pid) => `${name}\nPID ${pid}`,
  },

  system: {
    title: 'System details',
    os: 'Operating system',
    kernel: 'Kernel',
    model: 'Device',
    processor: 'Processor',
    uptime: (time) => `up ${time}`,
    duration: (days, hours, minutes) => (days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`),
    host: 'DSH process',
    hostDetail: (pid, memory, uptime) => `PID ${pid} · ${memory} · ${uptime}`,
  },

  battery: {
    title: 'Battery',
    charging: 'Charging',
    plugged: 'Plugged in',
    onBattery: 'On battery',
    remaining: (time) => `${time} left`,
  },

  error: 'Could not reach DSH. Try again.',
};

type Locale = ClientContext['locale'];

const select = (language: string) => (language.startsWith('zh') ? zh : en);
let source: Locale | undefined;

// Reassigned when the host language changes; modules read it at render time.
export let text = select(document.documentElement.lang);

export function bindLocale(locale: Locale) {
  source = locale;
  current();
  // Slot labels read `text` outside React, so keep it current even when no view re-renders.
  locale.subscribe(current);
}

function current() {
  if (source) text = select(source.getSnapshot().active);
  return text;
}

function subscribe(notify: () => void) {
  return source ? source.subscribe(notify) : () => {};
}

/** Re-renders a slot view when the host language changes. */
export function localized<P extends object>(View: React.ComponentType<P>) {
  return function Localized(props: P) {
    React.useSyncExternalStore(subscribe, current);
    return React.createElement(View, props);
  };
}
