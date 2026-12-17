import * as React from 'react';
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client';

import type { CpuStatus, Sample } from '../../shared';
import { percent, tone } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';
import { Trend } from './Trend';

export function CpuCard({ cpu, history, range }: { cpu?: CpuStatus; history: Sample[]; range: number }) {
  if (!cpu) return <Card title={text.metrics.cpu} />;
  return (
    <Card
      title={text.metrics.cpu}
      note={[cpu.brand, text.cpu.cores(cpu.cores)].filter(Boolean).join(' · ')}
      value={percent(cpu.load)}
      tone={tone(cpu.load)}
    >
      <Trend history={history} range={range} metric="cpu" tone={tone(cpu.load)} />
      <div className="cores" role="img" aria-label={`${text.cpu.perCore} ${cpu.perCore.map(percent).join(' ')}`}>
        {cpu.perCore.map((load, index) => (
          <Tooltip key={index} label={text.cpu.core(index + 1, percent(load))} side="top">
            <span className="core" data-tone={tone(load)}>
              <span style={{ height: Math.max(2, load) + '%' }} />
            </span>
          </Tooltip>
        ))}
      </div>
    </Card>
  );
}
