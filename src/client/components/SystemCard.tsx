import * as React from 'react';
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client';

import type { StatusSnapshot } from '../../shared';
import { bytes, duration, percent } from '../lib/format';
import { text } from '../locale';

// Everything that reads as text rather than as a chart stays folded away until asked for.
export function SystemCard({ snapshot }: { snapshot: StatusSnapshot }) {
  const { system, cpu, memory, network, battery, host } = snapshot;
  const rows: [string, string][] = [];
  if (system) {
    rows.push(
      [text.system.os, `${system.distro} ${system.release} (${system.arch})`],
      [text.system.kernel, system.kernel],
    );
    if (system.model) rows.push([text.system.model, system.model]);
  }
  if (cpu?.brand) rows.push([text.system.processor, `${cpu.brand} · ${text.cpu.cores(cpu.cores)}`]);
  if (cpu?.loadAverage) rows.push([text.cpu.loadAverage, cpu.loadAverage.map((value) => value.toFixed(2)).join(' / ')]);
  if (cpu?.temperature !== undefined) rows.push([text.cpu.temperature, text.cpu.celsius(Math.round(cpu.temperature))]);
  if (memory?.swapTotal) rows.push([text.memory.swap, `${bytes(memory.swapUsed)} / ${bytes(memory.swapTotal)}`]);
  const addresses = network
    ?.filter((row) => row.up && (row.ip4 || row.ip6))
    .map((row) => `${row.name} ${row.ip4 || row.ip6}`);
  if (addresses?.length) rows.push([text.metrics.network, addresses.join(' · ')]);
  if (battery) {
    const state = battery.charging
      ? text.battery.charging
      : battery.plugged
        ? text.battery.plugged
        : text.battery.onBattery;
    const left =
      !battery.plugged && battery.remaining ? text.battery.remaining(duration(battery.remaining * 60)) : undefined;
    rows.push([text.battery.title, [percent(battery.percent), state, left].filter(Boolean).join(' · ')]);
  }
  rows.push([
    text.system.host,
    text.system.hostDetail(host.pid, bytes(host.memory), text.system.uptime(duration(host.uptime))),
  ]);

  return (
    <details className="card" data-wide>
      <summary>
        {text.system.title}
        <IconChevronDownOutlineRegular size={14} />
      </summary>
      <dl className="facts">
        {rows.map(([label, value]) => (
          <React.Fragment key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </details>
  );
}
