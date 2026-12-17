import * as React from 'react';
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives/client';

import { mainVolume, type DiskStatus } from '../../shared';
import { bytes, percent, share, tone } from '../lib/format';
import { text } from '../locale';
import { Card } from './Card';

export function DiskCard({ disk }: { disk?: DiskStatus }) {
  const main = disk && mainVolume(disk.volumes);
  if (!disk || !main) return <Card title={text.metrics.disk} />;
  const use = share(main.used, main.size);
  return (
    <Card
      title={text.metrics.disk}
      note={text.disk.free(bytes(main.size - main.used))}
      value={percent(use)}
      tone={tone(use)}
    >
      <div className="volumes">
        {disk.volumes.map((volume) => {
          const full = share(volume.used, volume.size);
          return (
            <div className="usage" key={volume.device + volume.mount}>
              <Tooltip label={`${volume.mount}\n${volume.device} · ${volume.type}`} side="top">
                <span className="name">{volume.mount}</span>
              </Tooltip>
              <span className="figure">
                {bytes(volume.used)} / {bytes(volume.size)}
              </span>
              <div
                className="meter"
                data-tone={tone(full)}
                role="meter"
                aria-label={volume.mount}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(full)}
              >
                <span style={{ width: full + '%' }} />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
