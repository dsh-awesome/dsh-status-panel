import * as React from 'react';

import { tone, type Tone } from '../lib/format';

export function Meter({ label, value, fixedTone }: { label: string; value: number; fixedTone?: Tone }) {
  return (
    <div
      className="meter"
      data-tone={fixedTone ?? tone(value)}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
    >
      <span style={{ width: value + '%' }} />
    </div>
  );
}
