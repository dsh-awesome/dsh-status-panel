import * as React from 'react';
import {
  Button,
  ConnectionIndicator,
  IconWarningOutlineRegular,
  SegmentedControl,
  StateDot,
} from '@deepseek-ai/dsh-client-ui-primitives/client';

import { historyWindow, name } from '../../shared';
import { CpuCard } from '../components/CpuCard';
import { DiskCard } from '../components/DiskCard';
import { MemoryCard } from '../components/MemoryCard';
import { NetworkCard } from '../components/NetworkCard';
import { ProcessCard } from '../components/ProcessCard';
import { SystemCard } from '../components/SystemCard';
import { useStatus } from '../hooks/use-status';
import { duration } from '../lib/format';
import { recent, status as store } from '../lib/status';
import { text } from '../locale';

const ranges = { short: 2 * 60_000, medium: 15 * 60_000, long: historyWindow };
type Range = keyof typeof ranges;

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
      system.uptime !== undefined && text.system.uptime(duration(system.uptime)),
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <section className="dsh-status-panel">
      <div className="content">
        <header data-window-drag="">
          <div>
            <h1>{text.title}</h1>
            {systemInfo && <p className="note">{systemInfo}</p>}
          </div>
          {snapshot && (
            <div className="actions">
              {/* Polling keeps retrying while offline, so only the reconnecting state applies. */}
              <ConnectionIndicator
                state={offline ? 'connecting' : undefined}
                disconnectedLabel={text.common.offline}
                connectingLabel={text.common.offline}
                recoveredLabel={text.common.offline}
                reconnectActionLabel={text.common.reconnect}
                restartActionLabel={text.common.reconnect}
                onReconnect={store.retry}
              />
              <SegmentedControl
                id={name + '-range'}
                label={text.trend.range}
                value={span}
                onChange={setSpan}
                options={(Object.keys(ranges) as Range[]).map((value) => ({
                  value,
                  label: text.trend.span(ranges[value]),
                }))}
              />
            </div>
          )}
        </header>

        {!snapshot && !offline && (
          <div className="loading" role="status" aria-label={text.common.loading}>
            <StateDot state="ongoing" />
          </div>
        )}

        {!snapshot && offline && (
          <div className="error">
            <IconWarningOutlineRegular size={16} />
            <p role="alert">{text.error}</p>
            <Button variant="outline" size="sm" onClick={store.retry}>
              {text.common.retry}
            </Button>
          </div>
        )}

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
