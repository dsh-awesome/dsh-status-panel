import { name } from '../../shared';
import type { ClientContext } from '../context';

export function createPanel({ layout }: ClientContext) {
  const isOpen = () => layout.panelInfo.getSnapshot().activePanelId === name;
  return {
    isOpen,
    subscribe: (notify: () => void) => layout.panelInfo.subscribe(notify),
    toggle: () => layout.selectPanel(isOpen() ? null : name),
  };
}

export type Panel = ReturnType<typeof createPanel>;
