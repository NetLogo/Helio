import envSchema from 'env-schema';
import { type Static, Type } from 'typebox';
import { getServerCapabilities, getServerRole, ServerRole } from './role.ts';
import { assertNoTrustProxyMaxHops } from './trust-proxy.ts';

const NodeEnv = {
  development: 'development',
  production: 'production',
  test: 'test',
  staging: 'staging',
} as const;

export const LogLevel = {
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  error: 'error',
} as const;
export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

export const PostgresSslMode = {
  disable: 'disable',
  require: 'require',
} as const;
export type PostgresSslMode = (typeof PostgresSslMode)[keyof typeof PostgresSslMode];

const postgresSslQueries: Record<PostgresSslMode, string> = {
  [PostgresSslMode.disable]: 'sslmode=disable',
  [PostgresSslMode.require]: 'sslmode=require&uselibpqcompat=true',
};

const schema = Type.Object({
  SERVER_ROLE: Type.Optional(Type.Enum(ServerRole)),
  POSTGRES_URL: Type.String(),
  POSTGRES_PASSWORD: Type.String(),
  POSTGRES_USER: Type.String(),
  POSTGRES_DB: Type.String(),
  POSTGRES_SSLMODE: Type.Enum(PostgresSslMode, { default: PostgresSslMode.disable }),
  STORE_ENDPOINT: Type.String(),
  STORE_PUBLIC_ENDPOINT: Type.Optional(Type.String()),
  STORE_DOCKER_ENDPOINT: Type.Optional(Type.String()),
  STORE_ACCESS_KEY: Type.String(),
  STORE_SECRET_KEY: Type.String(),
  STORE_REGION: Type.String({ default: 'auto' }),
  STORE_PRIVATE_BUCKET: Type.String(),
  STORE_PUBLIC_BUCKET: Type.String(),
  // R2 serves the public bucket on a custom domain and will not presign that domain, so it has its own URL.
  STORE_PUBLIC_BUCKET_URL: Type.String(),
  STORE_BOOTSTRAP_BUCKETS: Type.Boolean({ default: false }),
  DOWNLOAD_TRACKING_ENABLED: Type.Boolean({ default: false }),
  CLOUDFLARE_ACCOUNT_ID: Type.Optional(Type.String()),
  CLOUDFLARE_API_TOKEN: Type.Optional(Type.String()),
  PROCESSING_SERVICE_URL: Type.String(),
  CLAMD_HOST: Type.Optional(Type.String()),
  CLAMD_PORT: Type.Integer({ default: 3310 }),
  TURNSTILE_SECRET_KEY: Type.String(),
  TURNSTILE_VERIFY_URL: Type.String({
    default: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  }),
  FRONTEND_URL: Type.String(),
  LOG_LEVEL: Type.Enum(LogLevel),
  NODE_ENV: Type.Enum(NodeEnv),
  HOST: Type.String({ default: 'localhost' }),
  PORT: Type.Number({ default: 3000 }),
  ALLOWED_ORIGINS: Type.Optional(Type.String()), // comma-separated list of allowed CORS origins
  BETTER_AUTH_SECRET: Type.String({ minLength: 32 }),
  BETTER_AUTH_URL: Type.String(),
  PRODUCT_NAME: Type.String({ default: 'NetLogo Package Manager' }),
  PRODUCT_VERSION: Type.String({ default: '0.1.0' }),
  PRODUCT_SUPPORT_EMAIL: Type.String({ default: 'feedback@ccl.northwestern.edu' }),
  SMTP_HOST: Type.String(),
  SMTP_PORT: Type.Number({ default: 587 }),
  SMTP_USER: Type.String({ default: '' }),
  SMTP_PASSWORD: Type.String({ default: '' }),
  SMTP_SECURE: Type.Boolean({ default: false }),
  SENDER_ADDRESS: Type.String(),
  IP_ADDRESS_HEADERS: Type.Optional(
    Type.String({
      default: 'cf-connecting-ip,X-Forwarded-For',
    }),
  ), // comma-separated list of IP address headers
  IP_HASH_SALT: Type.String({ default: 'change-me-ip-hash-salt' }),
  TRUST_PROXY_ADDRESSES: Type.Optional(Type.String({ default: '' })), // comma-separated proxy IPs or CIDRs
  TRUST_PROXY_MAX_HOPS: Type.Optional(Type.String()),
});

const env = envSchema<Static<typeof schema>>({
  dotenv: true,
  schema,
});

const envVariableToList = (value: string | undefined, delim = ','): Array<string> => {
  if (!value) return [];
  return value.split(delim).map((v) => v.trim());
};

const allowedOrigins = envVariableToList(env.ALLOWED_ORIGINS);
if (allowedOrigins.length === 0) {
  throw new Error('ALLOWED_ORIGINS must be set to at least one origin');
} else if (allowedOrigins.includes('*')) {
  throw new Error('ALLOWED_ORIGINS cannot include wildcard *');
} else if (allowedOrigins.length > 100) {
  throw new Error('ALLOWED_ORIGINS cannot include more than 100 origins');
}

assertNoTrustProxyMaxHops(env.TRUST_PROXY_MAX_HOPS);

const serverRole = getServerRole(env.SERVER_ROLE, env.NODE_ENV === NodeEnv.development);
const serverCapabilities = getServerCapabilities(serverRole);

function cloudflareConfig() {
  if (!serverCapabilities.worker || !env.DOWNLOAD_TRACKING_ENABLED) return null;
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new Error('Download tracking requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN');
  }
  return { accountId, apiToken, bucket: env.STORE_PUBLIC_BUCKET };
}

export default {
  cloudflare: cloudflareConfig(),
  nodeEnv: env.NODE_ENV,
  isDevelopment: env.NODE_ENV === NodeEnv.development,
  isProduction: env.NODE_ENV === NodeEnv.production,
  isStaging: env.NODE_ENV === NodeEnv.staging,
  version: env.PRODUCT_VERSION,
  log: {
    level: env.LOG_LEVEL,
  },
  server: {
    host: env.HOST,
    port: env.PORT,
    endpoint: env.NODE_ENV === NodeEnv.development ? `${env.HOST}:${env.PORT}` : env.HOST,
    ipAddressHeaders: envVariableToList(env.IP_ADDRESS_HEADERS),
    ipHashSalt: env.IP_HASH_SALT,
    role: serverRole,
  },
  db: {
    url: `postgres://${env.POSTGRES_USER}:${env.POSTGRES_PASSWORD}@${env.POSTGRES_URL}/${env.POSTGRES_DB}?${postgresSslQueries[env.POSTGRES_SSLMODE]}`,
  },
  storage: {
    accessKey: env.STORE_ACCESS_KEY,
    secretKey: env.STORE_SECRET_KEY,
    region: env.STORE_REGION,
    endpoints: {
      internal: env.STORE_ENDPOINT,
      external: env.STORE_PUBLIC_ENDPOINT ?? env.STORE_ENDPOINT,
      dev: env.STORE_DOCKER_ENDPOINT,
    },
    buckets: {
      private: { name: env.STORE_PRIVATE_BUCKET },
      // No fallback: public objects are read on the public domain, never through the S3 API.
      public: { name: env.STORE_PUBLIC_BUCKET, url: env.STORE_PUBLIC_BUCKET_URL },
    },
    bootstrapBuckets: env.STORE_BOOTSTRAP_BUCKETS,
  },
  cors: {
    allowedOrigins: envVariableToList(env.ALLOWED_ORIGINS),
  },
  trustProxy: {
    addresses: envVariableToList(env.TRUST_PROXY_ADDRESSES),
  },
  auth: {
    secret: env.BETTER_AUTH_SECRET,
    url: env.BETTER_AUTH_URL,
  },
  product: {
    name: env.PRODUCT_NAME,
    version: env.PRODUCT_VERSION,
    supportEmail: env.PRODUCT_SUPPORT_EMAIL,
  },
  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    secure: env.SMTP_SECURE,
    senderAddress: env.SENDER_ADDRESS,
  },
  processing: {
    serviceUrl: env.PROCESSING_SERVICE_URL,
  },
  scanner: env.CLAMD_HOST ? { host: env.CLAMD_HOST, port: env.CLAMD_PORT } : null,
  turnstile: {
    secretKey: env.TURNSTILE_SECRET_KEY,
    verifyUrl: env.TURNSTILE_VERIFY_URL,
  },
  frontend: {
    url: env.FRONTEND_URL,
  },
  workers: {
    enabled: serverCapabilities.worker,
  },
  api: {
    enabled: serverCapabilities.api,
  },
};
