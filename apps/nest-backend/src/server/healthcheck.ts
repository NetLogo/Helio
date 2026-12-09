import env from '#src/config/env.ts';
import { makeClamdScanner } from '#src/lib/clamd.ts';
import storage, { bucket, publicBucket } from '#src/lib/storage.ts';
import { prisma } from '#src/shared/db/prisma.client.ts';
import { HeadBucketCommand } from '@aws-sdk/client-s3';
import type { FastifyBaseLogger } from 'fastify';

const checkTimeoutMs = 3000;

type HealthCheck = {
  name: string;
  run: () => Promise<void>;
  optional: boolean;
};

export type HealthCheckDependencies = {
  prisma: Dependencies['prisma'];
  storage: Dependencies['storage'];
  bucket: Dependencies['bucket'];
  publicBucket: Dependencies['publicBucket'];
  scanner: Dependencies['scanner'];
};

async function headBucket(
  client: Dependencies['storage'],
  name: string | undefined,
): Promise<void> {
  await client.send(new HeadBucketCommand({ Bucket: name }), {
    abortSignal: AbortSignal.timeout(checkTimeoutMs),
  });
}

export function listHealthChecks(deps: HealthCheckDependencies): Array<HealthCheck> {
  const checks: Array<HealthCheck> = [
    {
      name: 'postgres',
      run: async () => {
        await deps.prisma.$queryRaw`SELECT 1`;
      },
      optional: false,
    },
    {
      name: 'privateBucket',
      run: async () => headBucket(deps.storage, deps.bucket.Name),
      optional: false,
    },
    {
      name: 'publicBucket',
      run: async () => headBucket(deps.storage, deps.publicBucket.Name),
      optional: false,
    },
  ];

  const { scanner } = deps;
  if (scanner) {
    // Uploads queue and retry their scan, so a clamd outage must not block startup.
    checks.push({
      name: 'clamd',
      run: async () => scanner.ping(AbortSignal.timeout(checkTimeoutMs)),
      optional: true,
    });
  }

  return checks;
}

type CheckOutcome = { name: string; optional: boolean; reason: string | null };

async function settleHealthChecks(checks: Array<HealthCheck>): Promise<Array<CheckOutcome>> {
  const results = await Promise.allSettled(checks.map(async (check) => check.run()));
  return checks.map((check, index) => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const result = results[index]!;
    if (result.status === 'fulfilled') return { ...check, reason: null };
    const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
    return { ...check, reason };
  });
}

export async function isHealthy(
  log: FastifyBaseLogger,
  checks: Array<HealthCheck>,
): Promise<boolean> {
  const failed = (await settleHealthChecks(checks)).filter(({ reason }) => reason !== null);
  for (const { name, optional, reason } of failed) {
    log.warn({ name, optional, reason }, `Health check failed for ${name}`);
  }
  return failed.every(({ optional }) => optional);
}

export async function runHealthChecks(
  log: FastifyBaseLogger,
  checks: Array<HealthCheck>,
): Promise<void> {
  log.info({ name: 'healthcheck', msg: 'Checking development service health' });

  type FailedCheck = { name: string; reason: string };
  const failedChecks: Array<FailedCheck> = [];
  const failedOptionalChecks: Array<FailedCheck> = [];
  for (const { name, optional, reason } of await settleHealthChecks(checks)) {
    if (reason === null) {
      log.info({ name }, `${name} is healthy`);
      continue;
    }

    log.warn({ name, reason }, `Health check failed for ${name}`);
    if (!optional) {
      failedChecks.push({ name, reason });
    } else {
      failedOptionalChecks.push({ name, reason });
    }
  }

  if (failedChecks.length > 0) {
    throw new Error(`Service check failed: ${failedChecks.map(({ name }) => name).join(', ')}`);
  }

  if (failedOptionalChecks.length > 0) {
    log.warn({
      name: 'optional-services',
      reason: `Some optional services failed`,
      msg: failedOptionalChecks,
    });
  }
  log.info('All required development services are healthy.');
}

export const checkServicesHealth = async (log: FastifyBaseLogger): Promise<void> => {
  if (!env.isDevelopment) return;

  const checks = listHealthChecks({
    prisma,
    storage,
    bucket,
    publicBucket,
    scanner: env.scanner ? makeClamdScanner(env.scanner) : null,
  });
  await runHealthChecks(log, checks);
};
