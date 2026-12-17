import {
  historyWindow,
  interval,
  snapshotPath,
  type Sample,
  type StatusSnapshot,
  type StatusSummary,
} from '../../shared';

interface StatusState {
  snapshot?: StatusSnapshot;
  history: Sample[];
  diskUse?: number;
  offline: boolean;
}

async function request(signal: AbortSignal, since: number, detail: boolean) {
  // Relative to the document so a deployment under a path prefix still reaches DSH.
  const url = new URL(`${snapshotPath.slice(1)}?since=${since}&detail=${detail ? 1 : 0}`, document.baseURI);
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal });
  if (!response.ok) throw new Error('network');
  return response.json() as Promise<StatusSnapshot | StatusSummary>;
}

export function recent(history: Sample[], range: number) {
  const last = history.at(-1);
  if (!last) return history;
  const start = history.findIndex((sample) => sample.time >= last.time - range);
  return start > 0 ? history.slice(start) : history;
}

function createStore() {
  let state: StatusState = { history: [], offline: false };
  const watchers = new Set<() => void>();
  const panels = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: AbortController | undefined;

  function update(next: Partial<StatusState>) {
    state = { ...state, ...next };
    watchers.forEach((notify) => notify());
  }

  function wanted() {
    return watchers.size > 0 && !document.hidden;
  }

  function schedule(delay: number) {
    if (!wanted() || timer !== undefined || pending) return;
    timer = setTimeout(poll, delay);
  }

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    pending?.abort();
    pending = undefined;
  }

  async function poll() {
    timer = undefined;
    const attempt = new AbortController();
    pending = attempt;
    const timeout = setTimeout(() => attempt.abort(), 8000);
    const detail = panels.size > 0;
    try {
      const seen = state.history.at(-1)?.time ?? 0;
      const result = await request(attempt.signal, seen, detail);
      if (pending !== attempt) return;
      update({
        snapshot: 'host' in result ? result : state.snapshot,
        history: result.history.length ? recent([...state.history, ...result.history], historyWindow) : state.history,
        diskUse: result.diskUse ?? state.diskUse,
        offline: false,
      });
    } catch {
      if (pending === attempt) update({ offline: true });
    } finally {
      clearTimeout(timeout);
      if (pending === attempt) {
        pending = undefined;
        // A panel may have opened during a summary request.
        schedule(!detail && panels.size ? 0 : interval);
      }
    }
  }

  function sync() {
    if (wanted()) schedule(0);
    else stop();
  }

  function watch(notify: () => void, detail = false) {
    if (detail) {
      panels.add(notify);
      clearTimeout(timer);
      timer = undefined;
    }
    watchers.add(notify);
    if (watchers.size === 1) document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      panels.delete(notify);
      watchers.delete(notify);
      if (watchers.size) return;
      document.removeEventListener('visibilitychange', sync);
      stop();
    };
  }

  // Asks again now instead of waiting out the interval; a request already on its way answers for itself.
  function retry() {
    if (pending) return;
    clearTimeout(timer);
    timer = undefined;
    schedule(0);
  }

  return {
    getSnapshot: () => state,
    retry,
    subscribe: (notify: () => void) => watch(notify),
    subscribePanel: (notify: () => void) => watch(notify, true),
  };
}

export const status = createStore();
