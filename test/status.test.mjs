import assert from 'node:assert/strict';
import { cpus, hostname } from 'node:os';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import {
  apply,
  cached,
  listVolumes,
  parseMeminfo,
  parseNetstat,
  parseProcNetDev,
  parseSwapUsage,
  parseVmStat,
  rankProcesses,
} from '../dist/index.js';

// The documented sampling: every 2 seconds, one hour of history, the top 5 processes in each ranking.
const interval = 2000;
const historyWindow = 60 * 60_000;
const topCount = 5;

function setup(t) {
  let route, stop;
  apply({
    effect(start) {
      stop = start();
      t.after(stop);
    },
    connection: { fetch: { register: (value) => (route = value) } },
  });
  const request = (query = '') => route.fetch(new Request('http://127.0.0.1' + route.path + query));
  const read = async (query) => (await request(query)).json();
  return { route, request, read, stop };
}

const volume = (mount, values = {}) => ({
  fs: '/dev/' + mount,
  type: 'ext4',
  size: 1000,
  used: 400,
  available: 600,
  mount,
  rw: true,
  ...values,
});

test('snapshots are uncached and shared by concurrent requests', async (t) => {
  const { route, request, read } = setup(t);
  assert.equal(route.path, '/api/dsh-status-panel/snapshot');
  assert.deepEqual(route.methods, ['GET']);
  const [response, other] = await Promise.all([request(), read()]);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { host, system, cpu, memory, disk, network, processes } = await response.json();
  assert.equal(host.pid, process.pid);
  assert.equal(system.hostname, hostname());
  assert.ok(system.uptime > 0);
  assert.deepEqual(cpu, other.cpu);
  assert.equal(cpu.perCore.length, cpus().length);
  for (const load of [cpu.load, ...cpu.perCore]) assert.ok(load >= 0 && load <= 100);
  assert.ok(memory.total > 0);
  assert.ok(Array.isArray(network));
  assert.ok(disk.volumes.length > 0);
  // The sidebar's disk figure is the system volume: `/`, or `C:` on Windows.
  const main = disk.volumes.find((row) => row.mount === '/' || /^C:/i.test(row.mount)) ?? disk.volumes[0];
  assert.equal((await read('?detail=0')).diskUse, (main.used / main.size) * 100);

  assert.deepEqual(processes, other.processes);
  for (const [rows, key] of [
    [processes.byCpu, 'cpu'],
    [processes.byMemory, 'memory'],
  ]) {
    assert.ok(rows.length > 0 && rows.length <= topCount);
    assert.deepEqual(
      rows,
      rows.toSorted((a, b) => b[key] - a[key]),
    );
    for (const row of rows) assert.deepEqual(Object.keys(row).sort(), ['cpu', 'memory', 'name', 'pid']);
  }
  assert.deepEqual(Object.keys(processes).sort(), ['byCpu', 'byMemory', 'running', 'total']);
});

test('process CPU is a share of every core on each platform', () => {
  const list = [
    { pid: 1, name: 'busy', cpu: 400, memRss: 1 },
    { pid: 2, name: 'idle', cpu: 0, memRss: 2 },
    ...Array.from({ length: 10 }, (_, index) => ({ pid: 10 + index, name: 'other', cpu: 1, memRss: 0 })),
  ];
  const data = { all: list.length, running: 1, list };
  const mac = rankProcesses(data, 'darwin', 8);
  assert.deepEqual(mac.byCpu[0], { pid: 1, name: 'busy', cpu: 50, memory: 1024 });
  assert.equal(mac.byCpu.length, topCount);
  assert.deepEqual(
    mac.byMemory.slice(0, 2).map((row) => row.pid),
    [2, 1],
  );
  assert.equal(rankProcesses(data, 'linux', 8).byCpu[0].cpu, 400);
});

test('sidebar polls only new samples and sampling ends on unload', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { read, stop } = setup(t);
  const summary = (since = 0) => read('?detail=0&since=' + since);
  async function next(since) {
    const end = Date.now() + 5000;
    do {
      const { history, diskUse, ...details } = await summary(since);
      assert.deepEqual(details, {});
      if (history.length) return history[0];
      await delay(25);
    } while (Date.now() < end);
    assert.fail('Timed out waiting for a sample');
  }

  const first = await next();
  assert.ok(first.cpu >= 0 && first.cpu <= 100);
  assert.ok(first.memory > 0 && first.memory <= 100);
  t.mock.timers.tick(interval);
  const second = await next(first.time);
  assert.ok(second.time > first.time);
  assert.deepEqual((await summary('never')).history, [first, second]);
  assert.deepEqual((await summary(first.time)).history, [second]);
  stop();
  t.mock.timers.tick(interval);
  await delay(50);
  assert.deepEqual((await summary(second.time)).history, []);
  t.mock.method(Date, 'now', () => second.time + historyWindow + 1);
  assert.deepEqual((await summary()).history, []);
});

test('a reading is reused until it expires and one caller loads at a time', async () => {
  let loads = 0;
  const read = cached(40, async () => ++loads);
  assert.deepEqual(await Promise.all([read(), read(), read()]), [1, 1, 1]);
  assert.equal(await read(), 1);
  await delay(60);
  assert.equal(await read(), 2);
});

test('a slow reading hands back the previous value and a failed one reports nothing', async () => {
  const pending = Promise.withResolvers();
  let loads = 0;
  const slow = cached(0, async () => (++loads === 1 ? 1 : pending.promise), 10);
  assert.equal(await slow(), 1);
  assert.equal(await slow(), 1);
  pending.resolve(2);
  assert.equal(await slow(), 2);

  const failing = cached(0, async () => {
    throw new Error('unsupported');
  });
  assert.equal(await failing(), undefined);
});

test('system, pseudo and read-only volumes stay out of the list', () => {
  const rows = [
    volume('/', { rw: false }),
    volume('/System/Volumes/Data'),
    volume('/Volumes/Installer', { rw: false }),
    volume('/dev/shm', { type: 'tmpfs' }),
    volume('/snap/core/1', { type: 'squashfs' }),
    volume('/Users/me/Library/Developer/CoreDevice/DeviceFS', { type: 'NFS' }),
    volume('/empty', { size: 0 }),
    volume('/home'),
    volume('D:', { rw: false }),
    volume('C:'),
  ];
  assert.deepEqual(
    listVolumes(rows).map((row) => row.mount),
    ['/', '/home', 'C:'],
  );
});

test('an APFS volume reports how full its shared container is', () => {
  for (const type of ['APFS', 'apfs']) {
    const [root] = listVolumes([volume('/', { type, used: 50, available: 200, rw: false })]);
    assert.equal(root.used, 800);
  }
  const [plain] = listVolumes([volume('/', { used: 50, available: 200 })]);
  assert.equal(plain.used, 50);
});

test('a device mounted twice is listed once and the list is bounded', () => {
  const twice = listVolumes([volume('/mnt/data/deep', { fs: '/dev/sda1' }), volume('/mnt', { fs: '/dev/sda1' })]);
  assert.deepEqual(
    twice.map((row) => row.mount),
    ['/mnt'],
  );
  const many = Array.from({ length: 30 }, (_, index) => volume('/mnt/' + index));
  assert.equal(listVolumes(many).length, 12);
});

test('macOS memory counts what apps and the system hold and leaves reclaimable cache out', () => {
  const report = [
    'Mach Virtual Memory Statistics: (page size of 16384 bytes)',
    'Pages free:                                    84695.',
    'Pages active:                                 764571.',
    'Pages inactive:                               757766.',
    'Pages wired down:                             296789.',
    'Pages purgeable:                               15075.',
    'File-backed pages:                            402549.',
    'Anonymous pages:                             1125778.',
    'Pages stored in compressor:                   300921.',
    'Pages occupied by compressor:                 149889.',
  ].join('\n');
  assert.equal(parseVmStat(report), (1125778 - 15075 + 296789 + 149889) * 16384);
  assert.equal(parseVmStat('Pages wired down: 10.\nAnonymous pages: 5.'), 15 * 4096);
  assert.equal(parseVmStat(''), 0);
});

test('macOS swap is read in whichever unit the system prints', () => {
  assert.deepEqual(parseSwapUsage('total = 8192.00M  used = 7308.75M  free = 883.25M  (encrypted)'), {
    swapTotal: 8192 * 1024 ** 2,
    swapUsed: 7308.75 * 1024 ** 2,
  });
  assert.deepEqual(parseSwapUsage('total = 2,00G  used = 0,50G  free = 1,50G'), {
    swapTotal: 2 * 1024 ** 3,
    swapUsed: 0.5 * 1024 ** 3,
  });
  assert.deepEqual(parseSwapUsage('unexpected'), { swapTotal: 0, swapUsed: 0 });
});

test('Linux memory splits into used, cached and free that add up to the total', () => {
  const report = [
    'MemTotal:       16000000 kB',
    'MemFree:         2000000 kB',
    'MemAvailable:   10000000 kB',
    'Buffers:          500000 kB',
    'SwapCached:            0 kB',
    'SwapTotal:       4000000 kB',
    'SwapFree:        3000000 kB',
  ].join('\n');
  assert.deepEqual(parseMeminfo(report), {
    total: 16000000 * 1024,
    used: 6000000 * 1024,
    cached: 8000000 * 1024,
    free: 2000000 * 1024,
    swapTotal: 4000000 * 1024,
    swapUsed: 1000000 * 1024,
  });
});

test('macOS interface counters come from the link rows, with or without a hardware address', () => {
  const report = [
    'Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll',
    'lo0        16384 <Link#1>                      54293122     0 47240343504 54293122     0 47240343504     0',
    'lo0        16384 127           127.0.0.1       54293122     -  47240343504 54293122     -  47240343504     -',
    'gif0*      1280  <Link#2>                             0     0          0        0     0          0     0',
    'en0        1500  <Link#7>    aa:bb:cc:dd:ee:ff 102794311     0 68188943189 248267985     0 213554865620     0',
    'en0        1500  192.168.50    192.168.50.11   102794311     -  68188943189 248267985     -  213554865620     -',
  ].join('\n');
  assert.deepEqual(Object.fromEntries(parseNetstat(report)), {
    lo0: { received: 47240343504, sent: 47240343504 },
    gif0: { received: 0, sent: 0 },
    en0: { received: 68188943189, sent: 213554865620 },
  });
});

test('Linux interface counters take received and sent bytes from each row', () => {
  const report = [
    'Inter-|   Receive                                                |  Transmit',
    ' face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed',
    '    lo: 1000 10 0 0 0 0 0 0 1000 10 0 0 0 0 0 0',
    '  eth0:123456789 900 0 0 0 0 0 0 987654321 800 0 0 0 0 0 0',
  ].join('\n');
  assert.deepEqual(Object.fromEntries(parseProcNetDev(report)), {
    lo: { received: 1000, sent: 1000 },
    eth0: { received: 123456789, sent: 987654321 },
  });
});
