import * as React from 'react';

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
        {note && <span className="note">{note}</span>}
      </header>
      {value && (
        <div className="value">
          {value}
          {tone !== 'normal' && (
            <span className="level" data-tone={tone}>
              {tone === 'danger' ? text.common.critical : text.common.high}
            </span>
          )}
        </div>
      )}
      {children ?? <p className="empty">{text.common.unavailable}</p>}
    </section>
  );
}
