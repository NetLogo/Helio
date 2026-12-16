import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  CreateBucketCommand,
  ListBucketsCommand,
  ListObjectsV2Command,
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
    send.mockReset();
    env.storage.bootstrapBuckets = true;
  });

  it('creates both missing buckets when bootstrapping', async () => {
    send.mockResolvedValueOnce({ Buckets: [] }).mockResolvedValue({});

    await initStorage();

    expect(sentOf(ListBucketsCommand)).toHaveLength(1);
    expect(sentOf(ListObjectsV2Command)).toHaveLength(0);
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

  it('only probes the configured buckets without bootstrap', async () => {
    env.storage.bootstrapBuckets = false;
    send.mockResolvedValue({});

    await initStorage();

    expect(send).toHaveBeenCalledTimes(2);
    expect(sentOf(ListObjectsV2Command).map((command) => command.input)).toEqual(
      expect.arrayContaining([
        { Bucket: 'nest', MaxKeys: 1 },
        { Bucket: 'nest-public', MaxKeys: 1 },
      ]),
    );
  });

  it.each(['nest', 'nest-public'])('preserves the cause when probing %s fails', async (name) => {
    env.storage.bootstrapBuckets = false;
    const cause = new Error('Access denied');
    send.mockImplementation(async (command: ListObjectsV2Command) => {
      if (command.input.Bucket === name) throw cause;
      return {};
    });

    await expect(initStorage()).rejects.toMatchObject({
      error: 'Storage Initialization Error',
      cause,
    });
  });

  it('preserves the cause when listing buckets during bootstrap fails', async () => {
    const cause = new Error('Access denied');
    send.mockRejectedValueOnce(cause);

    await expect(initStorage()).rejects.toMatchObject({
      error: 'Storage Initialization Error',
      cause,
    });
  });

  it('sets CORS on the private bucket for presigned downloads', async () => {
    send.mockResolvedValueOnce({ Buckets: [] }).mockResolvedValue({});

    await initStorage();

    expect(sentOf(PutBucketCorsCommand).map((command) => command.input.Bucket)).toEqual(['nest']);
  });
});
