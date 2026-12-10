import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import type { BundleSeed } from './manifest/index.ts';
import { privateBucket, publicBucket, storage } from './providers.ts';
import { buildStoredZip } from './zip.ts';

const FILES_DIR = new URL('./files/', import.meta.url);

export interface StoredObject {
  hash: string;
  body: Buffer;
  contentType: string;
}

function hashOf(body: Buffer, contentType: string): StoredObject {
  return { hash: createHash('sha256').update(body).digest('hex'), body, contentType };
}

export async function readBundle(bundle: BundleSeed): Promise<StoredObject> {
  const body =
    'fixture' in bundle
      ? await readFile(new URL(bundle.fixture, FILES_DIR))
      : buildStoredZip(bundle.entries);
  return hashOf(body, 'application/zip');
}

/** Same shape as the processing stub's lockfile (docker/processing-stub/server.mjs). */
export function stubLockfile(bundleHash: string): StoredObject {
  const body = JSON.stringify({
    stub: true,
    bundleKey: generateObjectKey(bundleHash),
    dependencies: {},
  });
  return hashOf(Buffer.from(body), 'application/json');
}

/** Writes the objects the way file.service.ts stores uploads and publish-version copies them to the public bucket. */
export class ObjectUploader {
  count = 0;

  async putPrivate(object: StoredObject): Promise<void> {
    await this.send(
      new PutObjectCommand({
        Bucket: privateBucket,
        Key: generateObjectKey(object.hash),
        Body: object.body,
        ContentType: object.contentType,
        Metadata: { filename: object.hash, createdAt: new Date().toISOString() },
      }),
    );
  }

  async putPublic(object: StoredObject, downloadName: string): Promise<void> {
    await this.send(
      new PutObjectCommand({
        Bucket: publicBucket,
        Key: generateObjectKey(object.hash),
        Body: object.body,
        ContentType: object.contentType,
        ContentDisposition: `attachment; filename="${downloadName}"`,
      }),
    );
  }

  private async send(command: PutObjectCommand): Promise<void> {
    await storage.send(command);
    this.count += 1;
  }
}
