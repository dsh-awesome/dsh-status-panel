import * as React from 'react';

import { name } from '../shared';
import { SummaryButton } from './components/SummaryButton';
import type { ClientContext } from './context';
import { createPanel } from './lib/panel';
import { StatusPanel } from './pages/StatusPanel';

export const inject = ['slots', 'layout'];

export function apply(ctx: ClientContext) {
  const panel = createPanel(ctx);
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: name }, StatusPanel));
  ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register({ name: 'sidebar.footer.action', id: name, order: 70 }, ({ wide }: { wide?: boolean }) => (
      <SummaryButton panel={panel} wide={wide} />
    )),
  );
}
