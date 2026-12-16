import * as React from 'react';
import { IconGaugeOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives/client';

import { useStatus } from '../hooks/use-status';
import { activity, percent, rate, tone, type Tone } from '../lib/format';
import type { Panel } from '../lib/panel';
import { text } from '../locale';

interface Figure {
  label: string;
  name: string;
  reading: string;
  spoken?: string;
  level: number;
  tone: Tone;
}

function usage(label: string, name: string, value: number | undefined): Figure {
  return {
    label,
    name,
    reading: value === undefined ? '–' : percent(value),
    level: value ?? 0,
    tone: tone(value ?? 0),
  };
}

export function SummaryButton({ panel, wide = true }: { panel: Panel; wide?: boolean }) {
  const { history, diskUse } = useStatus();
  const open = React.useSyncExternalStore(panel.subscribe, panel.isOpen);
  const latest = history.at(-1);
  const figures: Figure[] = [
    usage('CPU', text.cpu, latest?.cpu),
    usage('MEM', text.memory, latest?.memory),
    usage('DSK', text.disk, diskUse),
    {
      label: 'NET',
      name: text.network,
      reading: '↓ ' + rate(latest?.download, true),
      spoken: `↓ ${rate(latest?.download)} ↑ ${rate(latest?.upload)}`,
      level: activity(latest?.download),
      tone: 'normal',
    },
  ];
  const summary = [text.title, ...figures.map((figure) => `${figure.name} ${figure.spoken ?? figure.reading}`)].join(
    ' · ',
  );

  return (
    <button
      type="button"
      className="dsh-status-panel-summary"
      data-wide={wide}
      aria-pressed={open}
      aria-label={summary}
      title={summary}
      onClick={panel.toggle}
    >
      {wide ? (
        figures.map((figure) => (
          <span className="figure" key={figure.label} data-tone={figure.tone}>
            <span className="name">{figure.label}</span>
            <span className="value">{figure.reading}</span>
            <span className="bar">
              <span style={{ width: figure.level + '%' }} />
            </span>
          </span>
        ))
      ) : (
        <IconGaugeOutlineMedium size={18} />
      )}
    </button>
  );
}
