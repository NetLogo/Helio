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

const schema = Type.Object({
  SERVER_ROLE: Type.Optional(Type.Enum(ServerRole)),
  POSTGRES_URL: Type.String(),
  POSTGRES_PASSWORD: Type.String(),
  POSTGRES_USER: Type.String(),
  POSTGRES_DB: Type.String(),
  REDIS_HOST: Type.String(),
  REDIS_PORT: Type.Number(),
  STORE_ENDPOINT: Type.String(),
  STORE_PUBLIC_ENDPOINT: Type.Optional(Type.String()),
  STORE_DOCKER_ENDPOINT: Type.Optional(Type.String()),
  STORE_ACCESS_KEY: Type.String(),
  STORE_SECRET_KEY: Type.String(),
  STORE_REGION: Type.String({ default: 'auto' }),
  STORE_PUBLIC_BASE_URL: Type.Optional(Type.String()),
  STORE_BUCKET: Type.String(),
  STORE_BOOTSTRAP_BUCKET: Type.Boolean({ default: false }),
  GALAPAGOS_ENDPOINT: Type.String(),
  NETLOGO_SERVICES_ENDPOINT: Type.String(),
  LOG_LEVEL: Type.Enum(LogLevel),
  NODE_ENV: Type.Enum(NodeEnv),
  HOST: Type.String({ default: 'localhost' }),
  PORT: Type.Number({ default: 3000 }),
  ALLOWED_ORIGINS: Type.Optional(Type.String()), // comma-separated list of allowed CORS origins
  BETTER_AUTH_SECRET: Type.String({ minLength: 32 }),
  BETTER_AUTH_URL: Type.String(),
  PRODUCT_NAME: Type.String({ default: 'Nest' }),
  PRODUCT_DESCRIPTION: Type.String({
    default: 'The NetLogo package registry.',
  }),
  PRODUCT_KEYWORDS: Type.String({
    default:
      'netlogo,nest,packages,extensions,registry,agent-based,open-source',
  }),
  PRODUCT_LOGO_URL: Type.String({
    default: 'https://www.modelingcommons.org/logo.png',
  }),
  PRODUCT_BRAND_COLOR: Type.String({
    default: '#4e3bdd',
  }),
  PRODUCT_VERSION: Type.String({ default: '0.1.0' }),
  PRODUCT_DISPLAY_NAME: Type.Optional(Type.String()),
  PRODUCT_WEBSITE: Type.String({ default: 'https://www.modelingcommons.org' }),
  PRODUCT_SUPPORT_EMAIL: Type.String({ default: 'feedback@ccl.northwestern.edu' }),
  SMTP_HOST: Type.String(),
  SMTP_PORT: Type.Number({ default: 587 }),
  SMTP_USER: Type.String({ default: '' }),
  SMTP_PASSWORD: Type.String({ default: '' }),
  SMTP_SECURE: Type.Boolean({ default: false }),
  MAILPIT_URL: Type.String({ default: 'http://localhost:8025' }),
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

export default {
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
    url: `postgres://${env.POSTGRES_USER}:${env.POSTGRES_PASSWORD}@${env.POSTGRES_URL}/${env.POSTGRES_DB}?sslmode=disable`,
  },
  cache: {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    url: `redis://${env.REDIS_HOST}:${env.REDIS_PORT}`,
  },
  storage: {
    endpoint: env.STORE_ENDPOINT,
    publicEndpoint: env.STORE_PUBLIC_ENDPOINT ?? env.STORE_ENDPOINT,
    dockerEndpoint: env.STORE_DOCKER_ENDPOINT,
    accessKey: env.STORE_ACCESS_KEY,
    secretKey: env.STORE_SECRET_KEY,
    region: env.STORE_REGION,
    bucket: env.STORE_BUCKET,
    bootstrapBucket: env.STORE_BOOTSTRAP_BUCKET,
    publicBaseUrl:
      env.STORE_PUBLIC_BASE_URL ??
      `${env.STORE_PUBLIC_ENDPOINT ?? env.STORE_ENDPOINT}/${env.STORE_BUCKET}`,
  },
  galapagos: {
    endpoint: env.GALAPAGOS_ENDPOINT,
  },
  netlogoServices: {
    endpoint: env.NETLOGO_SERVICES_ENDPOINT,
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
    website: env.PRODUCT_WEBSITE,
    logoUrl: env.PRODUCT_LOGO_URL,
    brandColor: env.PRODUCT_BRAND_COLOR,
    supportEmail: env.PRODUCT_SUPPORT_EMAIL,
  },
  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    secure: env.SMTP_SECURE,
    senderAddress: env.SENDER_ADDRESS,
    mailpitUrl: env.MAILPIT_URL,
  },
  workers: {
    enabled: serverCapabilities.worker,
  },
  api: {
    enabled: serverCapabilities.api,
  },
};
