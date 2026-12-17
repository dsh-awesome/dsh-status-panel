import * as React from 'react';
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client';

import type { ProcessRow, ProcessStatus } from '../../shared';
import { bytes, share } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';

interface RankProps {
  title: string;
  rows: ProcessRow[];
  amount: (row: ProcessRow) => number;
  format: (value: number) => string;
}

// Bars compare the listed processes with each other: the longest belongs to the largest.
function Rank({ title, rows, amount, format }: RankProps) {
  const largest = Math.max(0, ...rows.map(amount));
  return (
    <div className="rank">
      <h4>{title}</h4>
      <ol>
        {rows.map((row) => (
          <li key={row.pid}>
            <Tooltip label={text.processes.detail(row.name, row.pid)} side="top">
              <span className="name">{row.name}</span>
            </Tooltip>
            <span className="bar" aria-hidden="true">
              <span style={{ width: share(amount(row), largest) + '%' }} />
            </span>
            <span className="figure">{format(amount(row))}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ProcessCard({ processes }: { processes?: ProcessStatus }) {
  if (!processes) return <Card title={text.processes.title} wide />;

  return (
    <Card title={text.processes.title} note={text.processes.count(processes.total, processes.running)} wide>
      <div className="split">
        <Rank
          title={text.processes.topCpu}
          rows={processes.byCpu}
          amount={(row) => row.cpu}
          format={(value) => value.toFixed(1) + '%'}
        />
        <Rank
          title={text.processes.topMemory}
          rows={processes.byMemory}
          amount={(row) => row.memory}
          format={(value) => bytes(value)}
        />
      </div>
    </Card>
  );
}
