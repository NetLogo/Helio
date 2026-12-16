import env from '#src/config/env.ts';
import { ExceptionBase } from '#src/shared/exceptions/exception-base.ts';
import {
  CreateBucketCommand,
  ListBucketsCommand,
  ListObjectsV2Command,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
  S3Client,
  type Bucket,
  type ListBucketsCommandOutput,
} from '@aws-sdk/client-s3';

class StorageInitializationError extends ExceptionBase {
  readonly statusCode = 500;
  readonly error = 'Storage Initialization Error';
}

const storage = new S3Client({
  region: env.storage.region,

  credentials: {
    accessKeyId: env.storage.accessKey,
    secretAccessKey: env.storage.secretKey,
  },

  endpoint: env.storage.endpoints.internal,
  forcePathStyle: true,
});

// R2 has no object ACLs and rejects the header; reads are public by bucket or presigned.
storage.middlewareStack.add(
  (next) => async (args) => {
    delete (args.request as { headers: Record<string, string> }).headers['x-amz-acl'];
    return next(args);
  },
  { step: 'build', name: 'dropObjectAcl' },
);

const signingStorageClient = new S3Client({
  region: env.storage.region,

  credentials: {
    accessKeyId: env.storage.accessKey,
    secretAccessKey: env.storage.secretKey,
  },

  endpoint: env.storage.endpoints.external,
  forcePathStyle: true,
});

function getDockerStorageClient() {
  return new S3Client({
    region: env.storage.region,

    credentials: {
      accessKeyId: env.storage.accessKey,
      secretAccessKey: env.storage.secretKey,
    },

    endpoint: env.storage.endpoints.dev,
    forcePathStyle: true,
  });
}

const bucket = { Name: env.storage.buckets.private.name } satisfies Bucket;
const publicBucket = { Name: env.storage.buckets.public.name } satisfies Bucket;

// Local stand-in only: R2 ignores bucket policies and serves the public bucket on its own domain.
const publicReadPolicy = {
  Version: '2012-10-17',
  Statement: [
    {
      Sid: 'AllowAnonymousReadOnPublicBucket',
      Effect: 'Allow',
      Principal: '*',
      Action: ['s3:GetObject'],
      Resource: [`arn:aws:s3:::${publicBucket.Name}/*`],
    },
  ],
};

async function createBucket(name: string): Promise<void> {
  try {
    await storage.send(new CreateBucketCommand({ Bucket: name }));
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      err.name !== 'BucketAlreadyExists' &&
      err.name !== 'BucketAlreadyOwnedByYou'
    ) {
      throw err;
    }
  }
}

export async function initStorage(): Promise<void> {
  if (!env.storage.bootstrapBuckets) {
    for (const { Name: name } of [bucket, publicBucket]) {
      try {
        await storage.send(new ListObjectsV2Command({ Bucket: name, MaxKeys: 1 }));
      } catch (err: unknown) {
        throw new StorageInitializationError(
          `Failed to list objects in storage bucket "${name}".`,
          err instanceof Error ? err : undefined,
        );
      }
    }
    return;
  }

  let buckets: ListBucketsCommandOutput;
  try {
    buckets = await storage.send(new ListBucketsCommand({}));
  } catch (err: unknown) {
    throw new StorageInitializationError(
      'Failed to list storage buckets. This can happen if the storage service is not running or the provided credentials are invalid.',
      err instanceof Error ? err : undefined,
    );
  }

  const existing = new Set(buckets.Buckets?.map((b) => b.Name));
  for (const { Name: name } of [bucket, publicBucket]) {
    if (name && !existing.has(name)) await createBucket(name);
  }

  await storage.send(
    new PutBucketPolicyCommand({
      Bucket: publicBucket.Name,
      Policy: JSON.stringify(publicReadPolicy),
    }),
  );

  await storage.send(
    new PutBucketCorsCommand({
      Bucket: bucket.Name,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: env.cors.allowedOrigins,
            AllowedMethods: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['ETag'],
            MaxAgeSeconds: 3000,
          },
        ],
      },
    }),
  );
}

const internalClient = storage;

export default storage;
export { bucket, getDockerStorageClient, internalClient, publicBucket, signingStorageClient };
