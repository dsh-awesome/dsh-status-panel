import * as React from 'react';

import type { StatusSnapshot } from '../../shared';
import { bytes, duration, percent } from '../lib/format';
import { text } from '../locale';
import { Facts } from './Card';

// Everything that reads as text rather than as a chart stays folded away until asked for.
export function SystemCard({ snapshot }: { snapshot: StatusSnapshot }) {
  const { system, cpu, memory, network, battery, host } = snapshot;
  const rows: [string, React.ReactNode][] = [];
  if (system) {
    rows.push([text.os, `${system.distro} ${system.release} (${system.arch})`], [text.kernel, system.kernel]);
    if (system.model) rows.push([text.model, system.model]);
  }
  if (cpu?.brand) rows.push([text.processor, `${cpu.brand} · ${text.cores(cpu.cores)}`]);
  if (cpu?.loadAverage) rows.push([text.loadAverage, cpu.loadAverage.map((value) => value.toFixed(2)).join(' / ')]);
  if (cpu?.temperature !== undefined) rows.push([text.temperature, Math.round(cpu.temperature) + ' °C']);
  if (memory?.swapTotal) rows.push([text.swap, `${bytes(memory.swapUsed)} / ${bytes(memory.swapTotal)}`]);
  const addresses = network
    ?.filter((row) => row.up && (row.ip4 || row.ip6))
    .map((row) => `${row.name} ${row.ip4 || row.ip6}`);
  if (addresses?.length) rows.push([text.network, addresses.join(' · ')]);
  if (battery) {
    const state = battery.charging ? text.charging : battery.plugged ? text.plugged : text.onBattery;
    const left = !battery.plugged && battery.remaining ? text.remaining(duration(battery.remaining * 60)) : undefined;
    rows.push([text.battery, [percent(battery.percent), state, left].filter(Boolean).join(' · ')]);
  }
  rows.push([text.host, text.hostDetail(host.pid, bytes(host.memory), duration(host.uptime))]);

  return (
    <details className="card" data-wide>
      <summary>{text.system}</summary>
      <Facts rows={rows} />
    </details>
  );
}
