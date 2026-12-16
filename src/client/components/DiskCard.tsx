import * as React from 'react';

import { mainVolume, type DiskStatus } from '../../shared';
import { bytes, percent, share, tone } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';
import { Meter } from './Meter';

export function DiskCard({ disk }: { disk?: DiskStatus }) {
  const main = disk && mainVolume(disk.volumes);
  if (!disk || !main) return <Card title={text.disk} />;
  const use = share(main.used, main.size);
  return (
    <Card title={text.disk} note={text.remaining(bytes(main.size - main.used))} value={percent(use)} tone={tone(use)}>
      <div className="volumes">
        {disk.volumes.map((volume) => (
          <div className="usage" key={volume.device + volume.mount}>
            <span className="name" title={`${volume.device} · ${volume.type}`}>
              {volume.mount}
            </span>
            <span className="figure">
              {bytes(volume.used)} / {bytes(volume.size)}
            </span>
            <Meter label={volume.mount} value={share(volume.used, volume.size)} />
          </div>
        ))}
      </div>
    </Card>
  );
}
