import * as React from 'react';
import { SegmentedControl, Tag } from '@deepseek-ai/dsh-client-ui-primitives/client';

import { name } from '../../shared';
import { CpuCard } from '../components/CpuCard';
import { DiskCard } from '../components/DiskCard';
import { MemoryCard } from '../components/MemoryCard';
import { NetworkCard } from '../components/NetworkCard';
import { ProcessCard } from '../components/ProcessCard';
import { SystemCard } from '../components/SystemCard';
import { useStatus } from '../hooks/use-status';
import { duration } from '../lib/format';
import { ranges, recent, type Range } from '../lib/status';
import { text } from '../locale';

export function StatusPanel() {
  const status = useStatus(true);
  const { snapshot, offline } = status;
  const [span, setSpan] = React.useState<Range>('short');
  const range = ranges[span];
  const history = recent(status.history, range);
  const { system, cpu, memory, disk, network } = snapshot ?? {};
  const systemInfo =
    system &&
    [
      system.hostname,
      `${system.distro} ${system.release}`,
      system.uptime !== undefined && `${text.uptime} ${duration(system.uptime)}`,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <section className="dsh-status-panel">
      <div className="content">
        <header data-window-drag="">
          <div>
            <h1>{text.title}</h1>
            <p className="note">{systemInfo ?? (!snapshot && !offline && text.loading)}</p>
          </div>
          <div className="actions">
            <div role="status">{offline && <Tag tone="danger">{text.offline}</Tag>}</div>
            <SegmentedControl
              id={name + '-range'}
              label={text.range}
              value={span}
              onChange={setSpan}
              options={(Object.keys(ranges) as Range[]).map((value) => ({ value, label: text.span(ranges[value]) }))}
            />
          </div>
        </header>

        {snapshot && (
          <div className="cards">
            <CpuCard cpu={cpu} history={history} range={range} />
            <MemoryCard memory={memory} history={history} range={range} />
            <DiskCard disk={disk} />
            <NetworkCard network={network} history={history} range={range} />
            <ProcessCard processes={snapshot.processes} />
            <SystemCard snapshot={snapshot} />
          </div>
        )}
      </div>
    </section>
  );
}
