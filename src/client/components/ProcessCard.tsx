import * as React from 'react';

import type { ProcessRow, ProcessStatus } from '../../shared';
import { bytes, share } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';

const shown = 5;

interface RankProps {
  title: string;
  rows: ProcessRow[];
  amount: (row: ProcessRow) => number;
  format: (value: number) => string;
}

// Bars compare the listed processes with each other: the longest belongs to the largest.
function Rank({ title, rows, amount, format }: RankProps) {
  const top = rows.slice(0, shown);
  const largest = Math.max(0, ...top.map(amount));
  return (
    <div className="rank">
      <h4>{title}</h4>
      <ol>
        {top.map((row) => (
          <li key={row.pid}>
            <span className="name" title={`${row.name} · PID ${row.pid}`}>
              {row.name}
            </span>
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
  if (!processes) return <Card title={text.processes} wide />;

  return (
    <Card title={text.processes} note={text.processCount(processes.total, processes.running)} wide>
      <div className="split">
        <Rank
          title={text.topCpu}
          rows={processes.byCpu}
          amount={(row) => row.cpu}
          format={(value) => value.toFixed(1) + '%'}
        />
        <Rank
          title={text.topMemory}
          rows={processes.byMemory}
          amount={(row) => row.memory}
          format={(value) => bytes(value)}
        />
      </div>
    </Card>
  );
}
