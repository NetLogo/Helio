import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  CreateBucketCommand,
  ListBucketsCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';

const { env, send } = vi.hoisted(() => ({
  env: {
    storage: {
      accessKey: 'key',
      secretKey: 'secret',
      region: 'auto',
      endpoints: { internal: 'http://s3.test', external: 'http://s3.test', dev: undefined },
      buckets: {
        private: { name: 'nest' },
        public: { name: 'nest-public', url: 'http://s3.test/nest-public' },
      },
      bootstrapBuckets: true,
    },
    cors: { allowedOrigins: ['http://localhost:3005'] },
  },
  send: vi.fn(),
}));

vi.mock('#src/config/env.ts', () => ({ default: env }));

vi.mock('@aws-sdk/client-s3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@aws-sdk/client-s3')>();
  return {
    ...actual,
    S3Client: class {
      send = send;
      middlewareStack = { add: vi.fn() };
    },
  };
});

import { initStorage } from '#src/lib/storage.ts';

const sentCommands = () => send.mock.calls.map(([command]) => command);
const sentOf = <T>(type: new (...args: never[]) => T): Array<T> =>
  sentCommands().filter((command): command is T => command instanceof type);

describe('initStorage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.storage.bootstrapBuckets = true;
  });

  it('creates both missing buckets when bootstrapping', async () => {
    send.mockResolvedValueOnce({ Buckets: [] }).mockResolvedValue({});

    await initStorage();

    expect(sentOf(CreateBucketCommand).map((command) => command.input.Bucket)).toEqual([
      'nest',
      'nest-public',
    ]);
  });

  it('creates only the bucket that is missing', async () => {
    send.mockResolvedValueOnce({ Buckets: [{ Name: 'nest' }] }).mockResolvedValue({});

    await initStorage();

    expect(sentOf(CreateBucketCommand).map((command) => command.input.Bucket)).toEqual([
      'nest-public',
    ]);
  });

  it('puts a read policy that names only the public bucket', async () => {
    send.mockResolvedValueOnce({ Buckets: [] }).mockResolvedValue({});

    await initStorage();

    const policies = sentOf(PutBucketPolicyCommand);
    expect(policies.map((command) => command.input.Bucket)).toEqual(['nest-public']);
    const policy = JSON.parse(policies[0]!.input.Policy!);
    expect(policy.Statement.flatMap((s: { Resource: Array<string> }) => s.Resource)).toEqual([
      'arn:aws:s3:::nest-public/*',
    ]);
  });

  it('never creates buckets or sends a policy without bootstrap', async () => {
    env.storage.bootstrapBuckets = false;
    send.mockResolvedValueOnce({ Buckets: [] }).mockResolvedValue({});

    await initStorage();

    expect(sentOf(ListBucketsCommand)).toHaveLength(1);
    expect(sentOf(CreateBucketCommand)).toEqual([]);
    expect(sentOf(PutBucketPolicyCommand)).toEqual([]);
  });

  it('sets CORS on the private bucket for presigned downloads', async () => {
    env.storage.bootstrapBuckets = false;
    send.mockResolvedValueOnce({ Buckets: [] }).mockResolvedValue({});

    await initStorage();

    expect(sentOf(PutBucketCorsCommand).map((command) => command.input.Bucket)).toEqual(['nest']);
  });
});
