import { describe, it, expect, vi } from 'vitest';
import { HeadBucketCommand } from '@aws-sdk/client-s3';
import type { FastifyBaseLogger } from 'fastify';
import {
  isHealthy,
  listHealthChecks,
  runHealthChecks,
  type HealthCheckDependencies,
} from '#src/server/healthcheck.ts';

const privateBucketName = 'nest-private';
const publicBucketName = 'nest-public';

function makeLog() {
  return { info: vi.fn(), warn: vi.fn() };
}

function makeStorage(unreachableBuckets: Array<string> = []) {
  const send = vi.fn(async (command: HeadBucketCommand) => {
    const name = command.input.Bucket ?? '';
    if (unreachableBuckets.includes(name)) throw new Error(`connect ECONNREFUSED for ${name}`);
    return {};
  });
  return { send } as unknown as Dependencies['storage'];
}

function makeScanner(ping: () => Promise<void>) {
  return { ping, scan: vi.fn() } as unknown as NonNullable<Dependencies['scanner']>;
}

function makeDeps(overrides: Partial<HealthCheckDependencies> = {}): HealthCheckDependencies {
  return {
    prisma: {
      $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    } as unknown as Dependencies['prisma'],
    storage: makeStorage(),
    bucket: { Name: privateBucketName },
    publicBucket: { Name: publicBucketName },
    scanner: null,
    ...overrides,
  };
}

async function run(deps: HealthCheckDependencies, log = makeLog()): Promise<void> {
  await runHealthChecks(log as unknown as FastifyBaseLogger, listHealthChecks(deps));
}

describe('healthcheck', () => {
  it('passes postgres, both buckets and clamd when all are reachable', async () => {
    const log = makeLog();
    const deps = makeDeps({ scanner: makeScanner(async () => {}) });

    await expect(run(deps, log)).resolves.toBeUndefined();

    const healthy = log.info.mock.calls.map(([, message]) => message as unknown);
    expect(healthy).toEqual(
      expect.arrayContaining([
        'postgres is healthy',
        'privateBucket is healthy',
        'publicBucket is healthy',
        'clamd is healthy',
      ]),
    );
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('fails when the private bucket is unreachable', async () => {
    const deps = makeDeps({ storage: makeStorage([privateBucketName]) });

    await expect(run(deps)).rejects.toThrow('Service check failed: privateBucket');
  });

  it('fails when the public bucket is unreachable', async () => {
    const deps = makeDeps({ storage: makeStorage([publicBucketName]) });

    await expect(run(deps)).rejects.toThrow('Service check failed: publicBucket');
  });

  it('only warns when clamd does not answer PONG', async () => {
    const log = makeLog();
    const deps = makeDeps({
      scanner: makeScanner(async () => {
        throw new Error('clamd: UNKNOWN COMMAND');
      }),
    });

    await expect(run(deps, log)).resolves.toBeUndefined();
    expect(log.warn).toHaveBeenCalledWith(
      { name: 'clamd', reason: 'clamd: UNKNOWN COMMAND' },
      'Health check failed for clamd',
    );
  });

  it('has no clamd check without a scanner', () => {
    const names = listHealthChecks(makeDeps()).map(({ name }) => name);

    expect(names).toEqual(['postgres', 'privateBucket', 'publicBucket']);
  });
});

describe('isHealthy', () => {
  async function check(deps: HealthCheckDependencies, log = makeLog()): Promise<boolean> {
    return isHealthy(log as unknown as FastifyBaseLogger, listHealthChecks(deps));
  }

  it('is true when every check passes', async () => {
    const log = makeLog();

    await expect(check(makeDeps({ scanner: makeScanner(async () => {}) }), log)).resolves.toBe(
      true,
    );
    expect(log.warn).not.toHaveBeenCalled();
  });

  it.each([privateBucketName, publicBucketName])(
    'is false when %s is unreachable',
    async (name) => {
      await expect(check(makeDeps({ storage: makeStorage([name]) }))).resolves.toBe(false);
    },
  );

  it('is false when postgres does not answer', async () => {
    const deps = makeDeps({
      prisma: {
        $queryRaw: vi.fn(async () => {
          throw new Error('connection refused');
        }),
      } as unknown as Dependencies['prisma'],
    });

    await expect(check(deps)).resolves.toBe(false);
  });

  it('stays true and only warns when clamd does not answer', async () => {
    const log = makeLog();
    const deps = makeDeps({
      scanner: makeScanner(async () => {
        throw new Error('clamd: UNKNOWN COMMAND');
      }),
    });

    await expect(check(deps, log)).resolves.toBe(true);
    expect(log.warn).toHaveBeenCalledWith(
      { name: 'clamd', optional: true, reason: 'clamd: UNKNOWN COMMAND' },
      'Health check failed for clamd',
    );
  });
});
