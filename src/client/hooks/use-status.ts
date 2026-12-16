import { useSyncExternalStore } from 'react';

import { status } from '../lib/status';

export function useStatus(panel = false) {
  return useSyncExternalStore(panel ? status.subscribePanel : status.subscribe, status.getSnapshot);
}
