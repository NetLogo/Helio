import { Value } from 'typebox/value';
import { OBJECT_KEY_PREFIX } from '#src/modules/file/domain/object-key.ts';
import {
  R2_ACCESS_LOG,
  TELEMETRY_RESPONSE,
  type R2AccessLog,
  type TelemetryEvent,
} from './cloudflare.schemas.ts';

const limit = 2000;

function buildParameters(bucket: string) {
  return {
    datasets: ['r2'],
    filters: [
      { key: 'bucket', operation: 'eq', type: 'string', value: bucket },
      { key: 'interface', operation: 'eq', type: 'string', value: 'Public' },
      { key: 'action', operation: 'eq', type: 'string', value: 'GetObject' },
      { key: 'resource.key', operation: 'starts_with', type: 'string', value: OBJECT_KEY_PREFIX },
      { key: 'resource.size', operation: 'gt', type: 'number', value: 0 },
      { key: 'response.bytes', operation: 'gt', type: 'number', value: 0 },
      { key: 'response.status', operation: 'in', type: 'number', value: '200,206' },
    ],
  };
}

function parseAccessLog(row: TelemetryEvent): R2AccessLog {
  const source: unknown = typeof row.source === 'string' ? JSON.parse(row.source) : row.source;
  const timestampNs = row.$metadata.timestampNs ?? `${row.timestamp}000000`;
  const event = {
    ...(source && typeof source === 'object' ? source : row),
    $metadata: { ...row.$metadata, timestampNs },
  };
  if (!Value.Check(R2_ACCESS_LOG, event)) throw new Error('Invalid R2 access log');
  return event;
}

async function readPage(response: Response) {
  if (!response.ok) throw new Error(`Cloudflare telemetry HTTP ${response.status}`);
  try {
    const data: unknown = await response.json();
    if (Value.Check(TELEMETRY_RESPONSE, data)) {
      return data.result.events.events.map(parseAccessLog);
    }
  } catch (error) {
    // JSON parse errors can include raw visitor data.
    if (!(error instanceof SyntaxError)) throw error;
  }
  throw new Error('Invalid Cloudflare telemetry response');
}

export function makeCloudflareService(config: {
  accountId: string;
  apiToken: string;
  bucket: string;
}) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/workers/observability/telemetry/query`;
  const parameters = buildParameters(config.bucket);

  return {
    async *getAccessLogs(
      from: Date,
      to: Date,
      signal?: AbortSignal,
    ): AsyncIterable<Array<R2AccessLog>> {
      const timeframe = { from: from.getTime(), to: to.getTime() };
      const seen = new Set<string>();
      let offset: string | undefined;
      while (true) {
        const timeout = AbortSignal.timeout(30_000);
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            queryId: 'nlpm-downloads',
            view: 'events',
            limit,
            timeframe,
            parameters,
            offset,
            offsetDirection: 'next',
          }),
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
        const page = await readPage(response);
        const last = page.at(-1);
        if (!last) return;
        offset = last.$metadata.id;
        if (seen.has(offset)) throw new Error('Repeated Cloudflare telemetry cursor');
        seen.add(offset);
        yield page.filter(
          (event) =>
            event.bucket === config.bucket &&
            event.interface === 'Public' &&
            event.action === 'GetObject',
        );
        if (page.length < limit) return;
      }
    },
  };
}

export default function cloudflareService({
  cloudflareConfig,
}: Pick<Dependencies, 'cloudflareConfig'>) {
  return cloudflareConfig ? makeCloudflareService(cloudflareConfig) : null;
}
