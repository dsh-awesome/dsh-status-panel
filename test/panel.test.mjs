import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import vm from 'node:vm';

import { interval } from '../src/shared.ts';

const code = readFileSync(new URL('../dist/client.js', import.meta.url), 'utf8');

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const document = Object.assign(new EventTarget(), {
    baseURI: 'http://localhost/dsh/',
    documentElement: { lang: 'zh' },
    hidden: false,
  });
  const views = new Map();
  const requests = [];
  let activePanelId, plugin, state;
  const react = {
    createElement: (tag, props, ...children) => ({ tag, props, children }),
    useState: (value) => [value],
    useSyncExternalStore(subscribe, snapshot) {
      t.after(subscribe(() => {}));
      const value = snapshot();
      if (typeof value !== 'boolean') state = snapshot;
      return value;
    },
  };
  const window = {
    __ModuleLoader__: {
      load(def) {
        plugin = def.factory((id) => (id === 'react' ? react : {}));
      },
    },
  };
  vm.runInNewContext(code, {
    window,
    document,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    async fetch(url, { signal }) {
      const query = url.searchParams;
      const response = Promise.withResolvers();
      requests.push({
        path: url.pathname,
        detail: query.get('detail'),
        since: query.get('since'),
        signal,
        ...response,
      });
      return response.promise;
    },
  });
  plugin.apply({
    slots: {
      inject: (_, register) => register(),
      register: ({ name }, view) => views.set(name, view),
    },
    layout: {
      panelInfo: { getSnapshot: () => ({ activePanelId }), subscribe: () => () => {} },
      selectPanel: (id) => (activePanelId = id),
    },
  });
  const action = views.get('sidebar.footer.action')({});
  const button = action.tag(action.props);
  return {
    toggle: button.props.onClick,
    active: () => activePanelId,
    open: () => views.get('main')({}),
    state: () => state(),
    hide(hidden) {
      document.hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    poll(ms = 0) {
      t.mock.timers.tick(ms);
      return requests.shift();
    },
  };
}

test('the sidebar toggles the panel and a pending summary is followed by a full snapshot', async (t) => {
  const env = setup(t);
  const summary = env.poll();
  assert.equal(summary.path, '/dsh/api/dsh-status-panel/snapshot');
  assert.equal(summary.detail, '0');
  env.toggle();
  assert.equal(env.active(), 'dsh-status-panel');
  env.open();
  assert.equal(env.poll(), undefined);
  summary.resolve(Response.json({ history: [{ time: 100 }], diskUse: 60 }));
  await flush();
  const detail = env.poll();
  assert.equal(detail.detail, '1');
  assert.equal(detail.since, '100');
  detail.resolve(Response.json({ host: { pid: 7 }, history: [{ time: 100 }, { time: 200 }] }));
  await flush();
  assert.equal(env.state().snapshot.host.pid, 7);
  assert.equal(env.state().diskUse, 60);
  assert.deepEqual(
    Array.from(env.state().history, (row) => row.time),
    [100, 200],
  );
  env.toggle();
  assert.equal(env.active(), null);
});

test('polling preserves readings on failure and resumes after the window is visible', async (t) => {
  const env = setup(t);
  env.poll().resolve(Response.json({ history: [{ time: 100 }] }));
  await flush();
  env.poll(interval).reject(new Error('offline'));
  await flush();
  assert.equal(env.state().offline, true);
  const pending = env.poll(interval);
  env.hide(true);
  assert.ok(pending.signal.aborted);
  assert.equal(env.poll(interval), undefined);
  env.hide(false);
  const retry = env.poll();
  assert.equal(retry.since, '100');
  retry.resolve(Response.json({ history: [{ time: 300 }] }));
  pending.resolve(Response.json({ history: [{ time: 200 }] }));
  await flush();
  assert.equal(env.state().offline, false);
  assert.deepEqual(
    Array.from(env.state().history, (row) => row.time),
    [100, 300],
  );
});
