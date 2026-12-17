import * as React from 'react';

import { name } from '../shared';
import { SummaryButton } from './components/SummaryButton';
import type { ClientContext } from './context';
import { bindLocale, localized } from './locale';
import { StatusPanel } from './pages/StatusPanel';

export const inject = ['slots', 'locale', 'layout'];

export function apply(ctx: ClientContext) {
  bindLocale(ctx.locale);
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: name }, localized(StatusPanel)));
  ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register(
      { name: 'sidebar.footer.action', id: name, order: 70 },
      localized(({ wide }: { wide?: boolean }) => <SummaryButton layout={ctx.layout} wide={wide} />),
    ),
  );
}
