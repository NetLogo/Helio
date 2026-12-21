import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import Fastify from 'fastify';
import { vi } from 'vitest';
import { addIdFormat } from '#src/shared/utils/validator.util.ts';

export async function buildApp(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const env = {
    ...parseEnv(readFileSync('.env.example', 'utf8')),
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
  };
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);

  // The application reads its database and worker configuration at import time.
  const { default: createServer } = await import('#src/server/index.ts');
  const app = Fastify({
    ajv: { customOptions: { keywords: ['example', 'x-enumDescriptions'] }, onCreate: addIdFormat },
  });
  vi.spyOn(S3Client.prototype, 'send').mockImplementation(async (command) => {
    if (!(command instanceof HeadBucketCommand)) throw new Error('Unexpected S3 request');
    return {};
  });
  await createServer(app);
  app.addHook('onClose', async () => app.diContainer.cradle.prisma.$disconnect());
  await app.ready();
  return app;
}
