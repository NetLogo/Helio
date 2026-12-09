import env from '#src/config/env.ts';
import { prisma } from '#src/shared/db/prisma.client.ts';
import type { FastifyBaseLogger } from 'fastify';

const checkTimeoutMs = 3000;

type HealthCheck = {
  name: string;
  run: () => Promise<void>;
  optional: boolean;
};

const checkPostgres = async (): Promise<void> => {
  await prisma.$queryRaw`SELECT 1`;
};

const checkObjectStorage = async (): Promise<void> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, checkTimeoutMs);

  try {
    const response = await fetch(env.storage.endpoints.internal, {
      method: 'GET',
      signal: controller.signal,
    });

    if (response.status >= 500) {
      throw new Error(`Object Storage returned HTTP ${response.status}`);
    }
  } finally {
    clearTimeout(timeout);
  }
};

export const checkServicesHealth = async (log: FastifyBaseLogger): Promise<void> => {
  if (!env.isDevelopment) return;

  const checks: Array<HealthCheck> = [
    { name: 'postgres', run: checkPostgres, optional: false },
    { name: 'objectStorage', run: checkObjectStorage, optional: false },
  ];

  log.info({ name: 'healthcheck', msg: 'Checking development service health' });

  const results = await Promise.allSettled(
    checks.map(async (check) => {
      await check.run();
      return check.name;
    }),
  );

  type FailedCheck = { name: string; reason: string };
  const failedChecks: Array<FailedCheck> = [];
  const failedOptionalChecks: Array<FailedCheck> = [];
  results.forEach((result, index) => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const check = checks[index]!;
    if (result.status === 'fulfilled') {
      log.info({ name: check.name ?? 'unknown' }, `${check.name} is healthy`);
      return;
    }

    const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
    log.warn({ name: check.name ?? 'unknown', reason }, ` Health check failed for ${check.name}`);
    if (!check.optional) {
      failedChecks.push({ name: check.name, reason });
    } else {
      failedOptionalChecks.push({ name: check.name, reason });
    }
  });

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
};
