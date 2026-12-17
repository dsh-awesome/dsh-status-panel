import * as React from 'react';

import type { MemoryStatus, Sample } from '../../shared';
import { bytes, percent, share, tone } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';
import { Trend } from './Trend';

export function MemoryCard({ memory, history, range }: { memory?: MemoryStatus; history: Sample[]; range: number }) {
  if (!memory) return <Card title={text.metrics.memory} />;
  const used = share(memory.used, memory.total);
  const parts = [
    { key: 'used', label: text.memory.used, size: memory.used },
    { key: 'cached', label: text.memory.cached, size: memory.cached },
    { key: 'free', label: text.memory.free, size: memory.free },
  ];

  return (
    <Card
      title={text.metrics.memory}
      note={`${bytes(memory.used)} / ${bytes(memory.total)}`}
      value={percent(used)}
      tone={tone(used)}
    >
      <Trend history={history} range={range} metric="memory" tone={tone(used)} />
      <div className="breakdown" data-tone={tone(used)}>
        <div className="parts" role="img" aria-label={`${text.metrics.memory} ${text.memory.used} ${percent(used)}`}>
          {parts.map(
            (part) => part.size > 0 && <span key={part.key} data-part={part.key} style={{ flexGrow: part.size }} />,
          )}
        </div>
        <ul className="legend">
          {parts.map((part) => (
            <li key={part.key}>
              <span className="swatch" data-part={part.key} />
              {part.label} {bytes(part.size)}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
