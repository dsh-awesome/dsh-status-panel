import type { ComponentType } from 'react';

export interface ClientContext {
  locale: {
    getSnapshot(): { active: string };
    subscribe(notify: () => void): () => void;
  };
  slots: {
    inject(slot: string, register: () => unknown): void;
    register<P>(
      options: { name: 'main'; key: string } | { name: 'sidebar.footer.action'; id: string; order: number },
      view: ComponentType<P>,
    ): unknown;
  };
  layout: {
    panelInfo: {
      getSnapshot(): { activePanelId: string | null };
      subscribe(callback: () => void): () => void;
    };
    /** `null` returns to the conversation. */
    selectPanel(id: string | null): void;
  };
}
