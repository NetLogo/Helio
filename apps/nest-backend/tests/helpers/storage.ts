import {
  DeleteBucketCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';

export function storageUrl() {
  const url = new URL(process.env['TEST_STORAGE_URL'] ?? 'http://127.0.0.1:8333');
  if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('Use local test storage');
  return url.origin;
}

export async function clearBuckets(drop = false) {
  const { default: storage, bucket, publicBucket } = await import('#src/lib/storage.ts');
  for (const { Name: Bucket } of [bucket, publicBucket]) {
    const { Contents } = await storage.send(new ListObjectsV2Command({ Bucket }));
    if (Contents?.length) {
      await storage.send(
        new DeleteObjectsCommand({
          Bucket,
          Delete: { Objects: Contents.map(({ Key }) => ({ Key })) },
        }),
      );
    }
    if (drop) await storage.send(new DeleteBucketCommand({ Bucket }));
  }
}
