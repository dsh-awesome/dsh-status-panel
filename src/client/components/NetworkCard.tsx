import * as React from 'react';

import type { NetworkInterface, Sample } from '../../shared';
import { rate } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';
import { Trend } from './Trend';

interface TrafficProps {
  metric: 'download' | 'upload';
  history: Sample[];
  range: number;
}

function Traffic({ metric, history, range }: TrafficProps) {
  return (
    <figure className="traffic">
      <figcaption className="value" aria-label={text[metric] + ' ' + rate(history.at(-1)?.[metric])}>
        {metric === 'download' ? '↓' : '↑'} {rate(history.at(-1)?.[metric])}
      </figcaption>
      <Trend history={history} range={range} metric={metric} height={56} interactive />
    </figure>
  );
}

interface Props {
  network?: NetworkInterface[];
  history: Sample[];
  range: number;
}

export function NetworkCard({ network, history, range }: Props) {
  if (!network) return <Card title={text.network} />;
  const primary = network[0];
  if (!primary) {
    return (
      <Card title={text.network}>
        <p className="empty">{text.noNetwork}</p>
      </Card>
    );
  }

  return (
    <Card title={text.network} note={[primary.name, primary.ip4 || primary.ip6].filter(Boolean).join(' · ')}>
      <div className="split flows">
        <Traffic metric="download" history={history} range={range} />
        <Traffic metric="upload" history={history} range={range} />
      </div>
    </Card>
  );
}
