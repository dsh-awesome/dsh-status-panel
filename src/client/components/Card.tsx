import * as React from 'react';
import { Tag } from '@deepseek-ai/dsh-client-ui-primitives/client';

import type { Tone } from '../lib/format';
import { text } from '../locale';

interface Props {
  title: string;
  note?: React.ReactNode;
  value?: string;
  tone?: Tone;
  wide?: boolean;
}

export function Card({ title, note, value, tone = 'normal', wide, children }: React.PropsWithChildren<Props>) {
  return (
    <section className="card" data-wide={wide}>
      <header>
        <h3>{title}</h3>
        {tone !== 'normal' && <Tag tone={tone}>{tone === 'danger' ? text.critical : text.high}</Tag>}
        {note && <span className="note">{note}</span>}
      </header>
      {value && <div className="value">{value}</div>}
      {children ?? <p className="empty">{text.unavailable}</p>}
    </section>
  );
}

export function Facts({ rows }: { rows: [label: string, value: React.ReactNode][] }) {
  return (
    <dl className="facts">
      {rows.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
