import * as React from 'react';

import type { NetworkInterface, Sample } from '../../shared';
import { rate, spoken } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';
import { Trend } from './Trend';

interface TrafficProps {
  metric: 'download' | 'upload';
  history: Sample[];
  range: number;
}

function Traffic({ metric, history, range }: TrafficProps) {
  const reading = rate(history.at(-1)?.[metric]);
  return (
    <figure className="traffic">
      <figcaption className="value" aria-label={text.metrics[metric] + ' ' + spoken(reading)}>
        {metric === 'download' ? '↓' : '↑'} {reading}
      </figcaption>
      <Trend history={history} range={range} metric={metric} />
    </figure>
  );
}

interface Props {
  network?: NetworkInterface[];
  history: Sample[];
  range: number;
}

export function NetworkCard({ network, history, range }: Props) {
  if (!network) return <Card title={text.metrics.network} />;
  const primary = network[0];
  if (!primary) {
    return (
      <Card title={text.metrics.network}>
        <p className="empty">{text.network.empty}</p>
      </Card>
    );
  }

  return (
    <Card title={text.metrics.network} note={[primary.name, primary.ip4 || primary.ip6].filter(Boolean).join(' · ')}>
      <div className="split flows">
        <Traffic metric="download" history={history} range={range} />
        <Traffic metric="upload" history={history} range={range} />
      </div>
    </Card>
  );
}
