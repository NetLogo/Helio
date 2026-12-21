import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import Fastify from 'fastify';
import { addIdFormat } from '#src/shared/utils/validator.util.ts';
import { createTestDatabase } from './database.ts';
import { externalServices, mockFetch, startScanner } from './external.ts';
import { clearBuckets, storageUrl } from './storage.ts';

export async function waitFor(predicate: () => Promise<boolean>, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  while (!(await predicate())) {
    if (Date.now() >= deadline) throw new Error('Timed out waiting for the expected result');
    await delay(100);
  }
}

function configure(databaseUrl: string, port: number) {
  const url = new URL(databaseUrl);
  const bucket = url.pathname.slice(1).replaceAll('_', '-');
  Object.assign(process.env, parseEnv(readFileSync('.env.example', 'utf8')), {
    NODE_ENV: 'test',
    SERVER_ROLE: 'standalone',
    DATABASE_URL: databaseUrl,
    POSTGRES_URL: url.host,
    POSTGRES_USER: url.username,
    POSTGRES_PASSWORD: url.password,
    POSTGRES_DB: url.pathname.slice(1),
    DOWNLOAD_TRACKING_ENABLED: 'true',
    CLOUDFLARE_ACCOUNT_ID: 'test',
    CLOUDFLARE_API_TOKEN: 'mock',
    CLAMD_HOST: '127.0.0.1',
    CLAMD_PORT: String(port),
    STORE_ENDPOINT: storageUrl(),
    STORE_PUBLIC_ENDPOINT: storageUrl(),
    STORE_PRIVATE_BUCKET: bucket,
    STORE_PUBLIC_BUCKET: bucket + '-public',
    STORE_PUBLIC_BUCKET_URL: storageUrl() + '/' + bucket + '-public',
  });
}

export async function startSuite() {
  const database = await createTestDatabase();
  const external = externalServices();
  const scanner = await startScanner(external);
  configure(database.url, scanner.port);
  const restore = mockFetch(external, storageUrl());
  const app = Fastify({
    ajv: { customOptions: { keywords: ['example', 'x-enumDescriptions'] }, onCreate: addIdFormat },
  });
  let initialized = false;
  async function close() {
    try {
      await app.close();
      if (initialized) await clearBuckets(true);
    } finally {
      restore();
      scanner.close();
      await database.close();
    }
  }
  try {
    const { default: env } = await import('#src/config/env.ts');
    const target = new URL(database.url);
    const configured = new URL(env.db.url);
    const bucket = target.pathname.slice(1).replaceAll('_', '-');
    if (
      configured.host !== target.host ||
      configured.pathname !== target.pathname ||
      env.storage.endpoints.internal !== storageUrl() ||
      env.storage.buckets.private.name !== bucket ||
      env.storage.buckets.public.name !== bucket + '-public'
    ) {
      throw new Error('Refusing to run outside the isolated test database and buckets');
    }
    const { default: transporter } = await import('#src/lib/mail.ts');
    Object.assign(transporter, {
      sendMail: async (message: (typeof external.mail)[number]) => {
        external.mail.push(message);
        return { messageId: 'test' };
      },
    });
    const { initStorage } = await import('#src/lib/storage.ts');
    await initStorage();
    initialized = true;
    const { default: createServer } = await import('#src/server/index.ts');
    await createServer(app);
    const { boss, prisma } = app.diContainer.cradle;
    app.addHook('onClose', async () => prisma.$disconnect());
    await app.ready();
    await boss.updateQueue('process-submission', { retryLimit: 0 });
    return { app, db: database.db, close, external };
  } catch (error) {
    await close();
    throw error;
  }
}

let current: Awaited<ReturnType<typeof startSuite>>;
export function suite() {
  return current;
}
export async function openSuite() {
  current = await startSuite();
}

export async function runJob(queue: string, data: object) {
  const { boss } = suite().app.diContainer.cradle;
  const id = await boss.send(queue, data);
  assert.ok(id);
  await waitFor(async () => {
    const [job] = await boss.findJobs(queue, { id });
    assert.ok(job && !['retry', 'failed'].includes(job.state), queue + ' failed');
    return job.state === 'completed';
  });
}
