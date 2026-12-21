import { parse } from 'pg-connection-string';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const requiredEnv = {
  SERVER_ROLE: 'standalone',
  NODE_ENV: 'test',
  LOG_LEVEL: 'info',
  POSTGRES_URL: '127.0.0.1:5432',
  POSTGRES_PASSWORD: 'test',
  POSTGRES_USER: 'admin',
  POSTGRES_DB: 'nest',
  STORE_ENDPOINT: 'http://s3.test',
  STORE_ACCESS_KEY: 'key',
  STORE_SECRET_KEY: 'secret',
  STORE_PRIVATE_BUCKET: 'nest',
  STORE_PUBLIC_BUCKET: 'nest-public',
  STORE_PUBLIC_BUCKET_URL: 'http://s3.test/nest-public',
  ALLOWED_ORIGINS: 'http://localhost:3005',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  SMTP_HOST: 'localhost',
  SENDER_ADDRESS: 'noreply@nest.test',
  PROCESSING_SERVICE_URL: 'http://processing.test',
  TURNSTILE_SECRET_KEY: 'secret',
  FRONTEND_URL: 'http://localhost:3005',
};

async function loadEnv() {
  vi.resetModules();
  return (await import('#src/config/env.ts')).default;
}

describe('env', () => {
  beforeEach(() => {
    for (const [key, value] of Object.entries(requiredEnv)) vi.stubEnv(key, value);
    vi.stubEnv('CLAMD_PORT', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('download tracking', () => {
    beforeEach(() => {
      vi.stubEnv('DOWNLOAD_TRACKING_ENABLED', undefined);
      vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '');
      vi.stubEnv('CLOUDFLARE_API_TOKEN', '');
    });

    it('defaults to disabled', async () => {
      expect((await loadEnv()).cloudflare).toBeNull();
    });

    it('requires credentials only on enabled workers', async () => {
      vi.stubEnv('DOWNLOAD_TRACKING_ENABLED', 'true');
      await expect(loadEnv()).rejects.toThrow('Download tracking requires');
      vi.stubEnv('SERVER_ROLE', 'api');
      expect((await loadEnv()).cloudflare).toBeNull();
    });

    it('uses the existing public bucket', async () => {
      vi.stubEnv('DOWNLOAD_TRACKING_ENABLED', 'true');
      vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'account');
      vi.stubEnv('CLOUDFLARE_API_TOKEN', 'test-token');
      expect((await loadEnv()).cloudflare).toEqual({
        accountId: 'account',
        apiToken: 'test-token',
        bucket: 'nest-public',
      });
    });
  });

  describe('scanner', () => {
    it('is null when CLAMD_HOST is unset', async () => {
      vi.stubEnv('CLAMD_HOST', undefined);

      expect((await loadEnv()).scanner).toBeNull();
    });

    it('takes CLAMD_HOST and the default port 3310 when set', async () => {
      vi.stubEnv('CLAMD_HOST', 'clamd.mail');

      expect((await loadEnv()).scanner).toEqual({ host: 'clamd.mail', port: 3310 });
    });
  });

  describe('db', () => {
    it('connects without TLS when POSTGRES_SSLMODE is unset', async () => {
      vi.stubEnv('POSTGRES_SSLMODE', undefined);

      expect(parse((await loadEnv()).db.url).ssl).toBe(false);
    });

    it('encrypts without verifying the server CA when POSTGRES_SSLMODE is require', async () => {
      vi.stubEnv('POSTGRES_SSLMODE', 'require');

      expect(parse((await loadEnv()).db.url).ssl).toEqual({ rejectUnauthorized: false });
    });

    it('rejects an unknown POSTGRES_SSLMODE', async () => {
      vi.stubEnv('POSTGRES_SSLMODE', 'verify-full');

      await expect(loadEnv()).rejects.toThrow();
    });
  });
});
