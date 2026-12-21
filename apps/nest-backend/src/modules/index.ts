import { prisma } from '#src/shared/db/prisma.client.ts';
import type { ExtendedPrismaClient } from '#src/lib/prisma.ts';
import makeRepositoryBase, {
  type RepositoryBaseFactory,
} from '#src/shared/db/repository-base.factory.ts';
import makePrismaTransactionManager from '#src/shared/db/prisma-transaction.manager.ts';
import type { TransactionManager } from '#src/shared/db/transaction.port.ts';
import makeBoss from '#src/shared/jobs/boss.ts';
import type { JobQueue } from '#src/shared/jobs/job-queue.port.ts';
import makePgBossJobQueue from '#src/shared/jobs/pg-boss.job-queue.ts';
import env from '#src/config/env.ts';
import { asFunction, asValue, type Resolver } from 'awilix';
import type { PgBoss } from 'pg-boss';
import type { FastifyBaseLogger } from 'fastify';
import type { Bucket, S3Client } from '@aws-sdk/client-s3';
import storage, { bucket, publicBucket } from '#src/lib/storage.ts';
import { makeFileDependencies } from '#src/modules/file/index.ts';
import { makeClamdScanner } from '#src/lib/clamd.ts';
import { makeProcessingClient } from '#src/lib/processing-client.ts';
import { makeTurnstile } from '#src/lib/turnstile.ts';

type Resolvers<T> = {
  [K in keyof T]: Resolver<T[K]>;
};

declare global {
  export interface Dependencies {
    logger: FastifyBaseLogger;
    prisma: ExtendedPrismaClient;
    db: ExtendedPrismaClient;
    storage: S3Client;
    bucket: Bucket;
    publicBucket: Bucket;
    repositoryBase: RepositoryBaseFactory;
    transactionManager: TransactionManager;
    boss: PgBoss;
    jobQueue: JobQueue;
    scanner: ReturnType<typeof makeClamdScanner> | null;
    processingClient: ReturnType<typeof makeProcessingClient>;
    turnstile: ReturnType<typeof makeTurnstile>;
  }
}

export function makeDependencies({
  logger,
}: {
  logger: FastifyBaseLogger;
}): Partial<Resolvers<Dependencies>> {
  return {
    logger: asValue(logger),
    prisma: asValue(prisma),
    db: asValue(prisma),
    storage: asValue(storage),
    bucket: asValue(bucket),
    publicBucket: asValue(publicBucket),
    repositoryBase: asFunction(makeRepositoryBase),
    transactionManager: asFunction(makePrismaTransactionManager),
    boss: asFunction(() => makeBoss({ logger, workersEnabled: env.workers.enabled })).singleton(),
    jobQueue: asFunction(makePgBossJobQueue).singleton(),
    scanner: asValue(env.scanner ? makeClamdScanner(env.scanner) : null),
    cloudflareConfig: asValue(env.cloudflare),
    processingClient: asValue(makeProcessingClient(env.processing)),
    turnstile: asValue(makeTurnstile(env.turnstile)),
    ...makeFileDependencies(),
  };
}
