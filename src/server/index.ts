import { name, snapshotPath } from '../shared';
import { createStatus } from './snapshot';

export { name };
export const inject = ['connection'];

// The tests load the built bundle, so the helpers they check one by one are exported from here.
export { cached } from './snapshot';
export {
  listVolumes,
  parseMeminfo,
  parseNetstat,
  parseProcNetDev,
  parseSwapUsage,
  parseVmStat,
  rankProcesses,
} from './platform';

interface HostContext {
  effect(register: () => () => void, label?: string): unknown;
  connection: {
    fetch: {
      register(route: {
        path: string;
        methods: string[];
        requestBody: 'buffered';
        fetch(request: Request): Promise<Response>;
      }): unknown;
    };
  };
}

export function apply(ctx: HostContext) {
  const status = createStatus();
  ctx.effect(status.start, name + ': sampling');
  ctx.connection.fetch.register({
    path: snapshotPath,
    methods: ['GET'],
    requestBody: 'buffered',
    async fetch(request) {
      const query = new URL(request.url).searchParams;
      const since = Number(query.get('since')) || 0;
      const body = query.get('detail') === '0' ? status.summary(since) : await status.read(since);
      return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
    },
  });
}
