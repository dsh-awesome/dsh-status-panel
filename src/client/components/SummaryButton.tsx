import * as React from 'react';
import { IconGaugeOutlineMedium, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client';

import { name } from '../../shared';
import type { ClientContext } from '../context';
import { useStatus } from '../hooks/use-status';
import { missing, percent, rate, spoken, tone, type Tone } from '../lib/format';
import { text } from '../locale';

interface Figure {
  label: string;
  name: string;
  reading: string;
  spoken: string;
  level: number;
  tone: Tone;
}

function usage(label: string, name: string, value: number | undefined): Figure {
  const reading = value === undefined ? missing : percent(value);
  return {
    label,
    name,
    reading,
    spoken: spoken(reading),
    level: value ?? 0,
    tone: tone(value ?? 0),
  };
}

export function SummaryButton({ layout, wide = true }: { layout: ClientContext['layout']; wide?: boolean }) {
  const { history, diskUse, offline } = useStatus();
  const isOpen = () => layout.panelInfo.getSnapshot().activePanelId === name;
  const open = React.useSyncExternalStore(layout.panelInfo.subscribe, isOpen);
  const latest = history.at(-1);
  const download = latest?.download;
  const figures: Figure[] = [
    usage(text.metrics.cpu, text.metrics.cpu, latest?.cpu),
    usage(text.summary.memory, text.metrics.memory, latest?.memory),
    usage(text.summary.disk, text.metrics.disk, diskUse),
    {
      label: text.summary.network,
      name: text.metrics.network,
      reading: '↓ ' + rate(download, true),
      spoken: `${text.metrics.download} ${spoken(rate(download))} ${text.metrics.upload} ${spoken(rate(latest?.upload))}`,
      // Log scale from 1 KB/s to roughly 100 MB/s.
      level: download && download > 1024 ? Math.min(100, Math.log10(download / 1024) * 20) : 0,
      tone: 'normal',
    },
  ];
  const summary = [
    text.title,
    offline && text.common.offline,
    ...figures.map((figure) => `${figure.name} ${figure.spoken}`),
  ]
    .filter(Boolean)
    .join(' · ');

  // The wide row shows every reading, so it only needs the tooltip to explain greyed-out readings.
  return (
    <Tooltip label={summary} delayMs={500} disabled={wide && !offline}>
      <button
        type="button"
        className="dsh-status-panel-summary"
        data-wide={wide}
        data-offline={offline}
        aria-pressed={open}
        aria-label={summary}
        onClick={() => layout.selectPanel(isOpen() ? null : name)}
      >
        {wide ? (
          figures.map((figure) => (
            <span className="figure" key={figure.name} data-tone={figure.tone}>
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
    </Tooltip>
  );
}
