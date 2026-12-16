import * as React from 'react';

import { interval, type Sample } from '../../shared';
import { percent, rate, type Tone } from '../lib/format';
import { text } from '../locale';

interface Props {
  history: Sample[];
  range: number;
  metric: Exclude<keyof Sample, 'time'>;
  tone?: Tone;
  height?: number;
  interactive?: boolean;
}

interface Point {
  time: number;
  value: number;
}

// Break the line across sleep and other gaps.
const gap = interval * 3;

export function Trend({ history, range, metric, tone = 'normal', height = 36, interactive }: Props) {
  const [hovered, setHovered] = React.useState<number>();
  const end = history.at(-1)?.time ?? 0;
  const start = end - range;
  const known: Point[] = [];
  const usage = metric === 'cpu' || metric === 'memory';
  const format = usage ? percent : rate;
  let top = usage ? 100 : 10 * 1024;
  for (const sample of history) {
    const value = sample[metric];
    if (value === undefined) continue;
    known.push({ time: sample.time, value });
    top = Math.max(top, value);
  }
  const column = (time: number) => ((time - start) / range) * 100;
  const row = (value: number) => height - 1 - (value / top) * (height - 2);

  const runs: Point[][] = [];
  for (const sample of known) {
    const run = runs.at(-1);
    if (run && sample.time - run[run.length - 1].time <= gap) run.push(sample);
    else runs.push([sample]);
  }
  const trace = (run: Point[]) =>
    'M' + run.map((sample) => column(sample.time).toFixed(2) + ' ' + row(sample.value).toFixed(2)).join('L');
  const paths = runs.map(trace);
  const line = paths.join('');
  const area = paths.map((path, index) => `${path}V${height}H${column(runs[index][0].time).toFixed(2)}Z`).join('');

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const time = start + ((event.clientX - box.left) / box.width) * range;
    let nearest: Point | undefined;
    for (const sample of known) {
      if (!nearest || Math.abs(sample.time - time) < Math.abs(nearest.time - time)) nearest = sample;
    }
    setHovered(nearest && Math.abs(nearest.time - time) <= Math.max(gap, range / 50) ? nearest.time : undefined);
  }

  const last = known.at(-1);
  const active = hovered === undefined ? undefined : known.find((sample) => sample.time === hovered);
  const x = active ? column(active.time) : 0;

  return (
    <div
      className="trend"
      data-tone={tone}
      role="img"
      aria-label={text.trend(text[metric], text.span(range), last ? format(last.value) : '–')}
      style={{ height }}
      onPointerMove={interactive ? handleMove : undefined}
      onPointerLeave={interactive ? () => setHovered(undefined) : undefined}
    >
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="area" d={area} />
        <path className="line" d={line} />
      </svg>
      {active && (
        <>
          <span className="crosshair" style={{ left: x + '%' }} />
          <span className="marker" style={{ left: x + '%', top: row(active.value) }} />
          <span className="readout" data-side={x < 50 ? 'right' : 'left'} style={{ left: x + '%' }}>
            <strong>{format(active.value)}</strong>
            {text.ago(Math.round((end - active.time) / 1000))}
          </span>
        </>
      )}
    </div>
  );
}
