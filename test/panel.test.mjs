import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import vm from 'node:vm';

const code = readFileSync(new URL('../dist/client.js', import.meta.url), 'utf8');
// The sampling interval, which is also how often the client asks.
const interval = 2000;

// Renders function components all the way down; host primitives stay as elements named after the export.
function render(node) {
  if (Array.isArray(node)) return node.flatMap(render);
  if (node === false || node == null) return [];
  if (typeof node !== 'object') return [String(node)];
  if (typeof node.tag === 'function') return render(node.tag({ ...node.props, children: node.children }));
  return [{ tag: node.tag, props: node.props ?? {}, children: render(node.children) }];
}

function find(nodes, match) {
  for (const node of nodes) {
    if (typeof node === 'string') continue;
    if (match(node)) return node;
    const found = find(node.children, match);
    if (found) return found;
  }
}

const textOf = (nodes) => nodes.map((node) => (typeof node === 'string' ? node : textOf(node.children))).join('');

function setup(t, { language = 'zh-CN' } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const document = Object.assign(new EventTarget(), {
    baseURI: 'http://localhost/dsh/',
    documentElement: { lang: 'zh' },
    hidden: false,
  });
  const views = new Map();
  const requests = [];
  let activePanelId = null;
  let plugin;
  const react = {
    Fragment: 'Fragment',
    createElement: (tag, props, ...children) => ({ tag, props, children }),
    useState: (value) => [value, () => {}],
    useSyncExternalStore(subscribe, snapshot) {
      t.after(subscribe(() => {}));
      return snapshot();
    },
  };
  const primitives = new Proxy({}, { get: (_, key) => key });
  vm.runInNewContext(code, {
    window: {
      __ModuleLoader__: {
        load(def) {
          plugin = def.factory((id) => (id === 'react' ? react : primitives));
        },
      },
    },
    document,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    async fetch(url, { signal }) {
      const response = Promise.withResolvers();
      const query = url.searchParams;
      requests.push({ url, detail: query.get('detail'), since: query.get('since'), signal, ...response });
      return response.promise;
    },
  });
  plugin.apply({
    locale: { getSnapshot: () => ({ active: language }), subscribe: () => () => {} },
    slots: {
      inject: (_, register) => register(),
      register: ({ name }, view) => views.set(name, view),
    },
    layout: {
      panelInfo: { getSnapshot: () => ({ activePanelId }), subscribe: () => () => {} },
      selectPanel: (id) => (activePanelId = id),
    },
  });
  const button = (wide = true) =>
    find(render(react.createElement(views.get('sidebar.footer.action'), { wide })), (node) => node.tag === 'button');
  // The sidebar is always on screen, so it starts polling.
  button();
  return {
    button,
    panel: () => render(react.createElement(views.get('main'), {})),
    active: () => activePanelId,
    hide(hidden) {
      document.hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    next(ms = 0) {
      t.mock.timers.tick(ms);
      return requests.shift();
    },
  };
}

const snapshot = (values = {}) => ({
  time: 1000,
  host: { pid: 7, memory: 200 * 1024 ** 2, uptime: 3600 },
  history: [{ time: 1000, cpu: 97, memory: 40, download: 2048, upload: 0 }],
  cpu: { brand: 'Test CPU', cores: 2, load: 97, perCore: [96, 98] },
  memory: { total: 1000, used: 400, cached: 100, free: 500, swapTotal: 0, swapUsed: 0 },
  disk: { volumes: [{ mount: '/', device: '/dev/disk1', type: 'apfs', size: 1000, used: 880 }] },
  network: [{ name: 'en0', up: true, ip4: '10.0.0.2', ip6: '' }],
  processes: { total: 300, running: 2, byCpu: [{ pid: 1, name: 'busy', cpu: 12.34, memory: 1024 }], byMemory: [] },
  ...values,
});

test('the sidebar toggles the panel and a pending summary is followed by a full snapshot', async (t) => {
  const env = setup(t);
  const summary = env.next();
  assert.equal(summary.url.pathname, '/dsh/api/dsh-status-panel/snapshot');
  assert.equal(summary.detail, '0');
  env.button().props.onClick();
  assert.equal(env.active(), 'dsh-status-panel');
  env.panel();
  assert.equal(env.next(), undefined);
  summary.resolve(Response.json({ history: [{ time: 100 }], diskUse: 60 }));
  await flush();
  const detail = env.next();
  assert.equal(detail.detail, '1');
  assert.equal(detail.since, '100');
  detail.resolve(Response.json({ host: { pid: 7, memory: 0, uptime: 0 }, history: [{ time: 200 }] }));
  await flush();
  assert.match(textOf([find(env.panel(), (node) => node.tag === 'dl')]), /PID 7/);
  assert.match(env.button().props['aria-label'], /磁盘 60%/);
  // Both samples are kept, so the next request only asks for what came after the second.
  assert.equal(env.next(interval).since, '200');
  env.button().props.onClick();
  assert.equal(env.active(), null);
});

test('polling preserves readings on failure and resumes after the window is visible', async (t) => {
  const env = setup(t);
  env.next().resolve(Response.json({ history: [{ time: 100, cpu: 42 }], diskUse: 60 }));
  await flush();
  env.next(interval).reject(new Error('offline'));
  await flush();
  const offline = env.button().props;
  assert.equal(offline['data-offline'], true);
  assert.match(offline['aria-label'], /重新连接中 · CPU 42%/);
  const pending = env.next(interval);
  env.hide(true);
  assert.ok(pending.signal.aborted);
  assert.equal(env.next(interval), undefined);
  env.hide(false);
  const resumed = env.next();
  assert.equal(resumed.since, '100');
  resumed.resolve(Response.json({ history: [{ time: 300, cpu: 10 }] }));
  // The answer to the abandoned request arrives late and is ignored.
  pending.resolve(Response.json({ history: [{ time: 200, cpu: 99 }] }));
  await flush();
  const online = env.button().props;
  assert.equal(online['data-offline'], false);
  assert.match(online['aria-label'], /CPU 10%/);
  assert.equal(env.next(interval).since, '300');
});

test('the sidebar names missing readings and the narrow sidebar shows only the icon', (t) => {
  const env = setup(t);
  const wide = env.button();
  assert.equal(wide.props['data-offline'], false);
  assert.equal(
    wide.props['aria-label'],
    '状态面板 · CPU 暂无数据 · 内存 暂无数据 · 磁盘 暂无数据 · 网络 下载 暂无数据 上传 暂无数据',
  );
  assert.equal(textOf(wide.children), 'CPU—内存—磁盘—网络↓ —');
  assert.equal(env.button(false).children[0].tag, 'IconGaugeOutlineMedium');
});

test('the panel shows a loading state, then an error whose retry asks again at once', async (t) => {
  const env = setup(t);
  const loading = (node) => node.props.role === 'status' && node.props['aria-label'] === '加载中…';
  assert.ok(find(env.panel(), loading));
  env.next().reject(new Error('offline'));
  await flush();
  const page = env.panel();
  // Rendering subscribes the panel again, which asks at once.
  env.next().reject(new Error('offline'));
  await flush();
  assert.equal(find(page, loading), undefined);
  assert.equal(textOf([find(page, (node) => node.props.role === 'alert')]), '无法连接 DSH，请重试');
  const retry = find(page, (node) => node.props.variant === 'outline');
  assert.equal(env.next(), undefined);
  retry.props.onClick();
  const again = env.next();
  assert.equal(again.detail, '1');
  retry.props.onClick();
  assert.equal(env.next(), undefined);
  again.resolve(Response.json(snapshot()));
  await flush();
  const recovered = env.panel();
  assert.equal(
    find(recovered, (node) => node.props.role === 'alert'),
    undefined,
  );
  assert.ok(find(recovered, (node) => node.props.className === 'cards'));
  assert.equal(env.button().props['data-offline'], false);
});

test('the panel flags high readings and lists what it read', async (t) => {
  const env = setup(t, { language: 'en' });
  env.panel();
  env.next().resolve(Response.json(snapshot()));
  await flush();
  const page = env.panel();
  const card = (title) => [find(page, (node) => node.tag === 'section' && textOf(node.children).startsWith(title))];
  const value = (title) => textOf([find(card(title), (node) => node.props.className === 'value')]);
  assert.equal(value('CPU'), '97%Critical');
  assert.equal(value('Disk'), '88%High');
  assert.equal(value('Memory'), '40%');
  assert.equal(find(card('Disk'), (node) => node.props.role === 'meter').props['aria-valuenow'], 88);
  assert.match(textOf(card('Network')), /↓ 2\.0 KB\/s.*↑ 0 B\/s/);
  assert.match(textOf(card('Processes')), /300 total, 2 running.*busy.*12\.3%/);
  assert.match(textOf([find(page, (node) => node.tag === 'dl')]), /DSH processPID 7 · 200 MB · up 1h 0m/);
});
