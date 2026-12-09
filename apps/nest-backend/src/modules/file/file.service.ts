import { createHash } from 'node:crypto';
import { signingStorageClient } from '#src/lib/storage.ts';
import { FileNotFoundError } from '#src/modules/file/domain/file.errors.ts';
import { parseMetadata, type FileMetadata } from '#src/modules/file/domain/file.types.ts';
import {
  generateObjectKey,
  OBJECT_KEY_PREFIX,
  parseObjectKey,
} from '#src/modules/file/domain/object-key.ts';
import {
  type Bucket,
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  getSignedUrl,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  PutObjectCommand,
  type StorageClient,
} from '#src/shared/storage/index.ts';

export type FileInfo = {
  key: string;
  contentType: string;
  sizeBytes: bigint;
  metadata: FileMetadata;
};

export type StoredObject = {
  hash: string;
  lastModified: Date;
};

export default function makeFileService({
  fileDomain,
  storage,
  bucket,
  publicBucket,
  publicBucketUrl,
}: Dependencies) {
  // The key is the SHA-256 of the bytes, so a second put of the same bytes rewrites identical content under the same key.
  // Hashing the buffer the multipart parser already holds is fine: the upload cap in config/rules.ts bounds it.
  async function store(body: Buffer, contentType: string): Promise<{ hash: string }> {
    const hash = createHash('sha256').update(body).digest('hex');
    await storage.send(
      new PutObjectCommand({
        Bucket: bucket.Name,
        Key: generateObjectKey(hash),
        Body: body,
        ContentType: contentType,
        Metadata: { filename: hash, createdAt: new Date().toISOString() },
      }),
    );
    return { hash };
  }

  async function listObjects(target: Bucket): Promise<Array<StoredObject>> {
    const objects: Array<StoredObject> = [];
    let continuationToken: string | undefined;
    do {
      const page = await storage.send(
        new ListObjectsV2Command({
          Bucket: target.Name,
          Prefix: OBJECT_KEY_PREFIX,
          ContinuationToken: continuationToken,
        }),
      );
      for (const object of page.Contents ?? []) {
        const hash = object.Key ? parseObjectKey(object.Key) : null;
        if (hash && object.LastModified) objects.push({ hash, lastModified: object.LastModified });
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);
    return objects;
  }

  return {
    store,

    async upload(params: {
      filename: string;
      buffer: Buffer;
      contentType: string;
    }): Promise<{ hash: string }> {
      const file = fileDomain.createFile(params);
      return store(file.blob, file.contentType);
    },

    async getMetadata(key: string): Promise<FileInfo> {
      const head = await storage.send(new HeadObjectCommand({ Bucket: bucket.Name, Key: key }));
      if (!head) throw new FileNotFoundError(key);
      const metadata = parseMetadata(key, head.Metadata);
      return {
        key,
        contentType: head.ContentType ?? 'application/octet-stream',
        sizeBytes: BigInt(head.ContentLength ?? 0),
        metadata,
      };
    },

    getPublicUrl(key: string): string {
      return `${publicBucketUrl}/${key}`;
    },

    async getUrl(
      key: string,
      options: { downloadName: string; client?: StorageClient; expiresIn?: number },
    ): Promise<string> {
      const { downloadName, expiresIn = 3600, client = signingStorageClient } = options;
      return getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: bucket.Name,
          Key: key,
          ResponseContentDisposition: `attachment; filename="${downloadName}"`,
        }),
        { expiresIn },
      );
    },

    async download(key: string): Promise<{
      blob: Buffer<ArrayBuffer>;
      contentType: string;
      filename: string;
    }> {
      const res = await storage.send(new GetObjectCommand({ Bucket: bucket.Name, Key: key }));
      if (!res.Body) throw new FileNotFoundError(key);
      const metadata = parseMetadata(key, res.Metadata);
      const bytes = await res.Body.transformToByteArray();
      const blob = Buffer.from(bytes);
      return {
        blob,
        contentType: res.ContentType ?? 'application/octet-stream',
        filename: metadata.filename,
      };
    },

    async delete(key: string): Promise<void> {
      await storage.send(new DeleteObjectCommand({ Bucket: bucket.Name, Key: key }));
    },

    // Two versions with identical bytes share one public object, so it keeps the download name of whichever copied last.
    // Accepted: NetLogo downloads by URL, the name only matters to a browser.
    async copyToPublic(
      key: string,
      options: { contentType: string; downloadName: string },
    ): Promise<void> {
      await storage.send(
        new CopyObjectCommand({
          Bucket: publicBucket.Name,
          Key: key,
          CopySource: `${bucket.Name}/${encodeURIComponent(key)}`,
          MetadataDirective: 'REPLACE',
          ContentType: options.contentType,
          ContentDisposition: `attachment; filename="${options.downloadName}"`,
        }),
      );
    },

    async existsPublic(key: string): Promise<boolean> {
      try {
        await storage.send(new HeadObjectCommand({ Bucket: publicBucket.Name, Key: key }));
        return true;
      } catch (error: unknown) {
        if (error instanceof NotFound) return false;
        throw error;
      }
    },

    async headPrivate(key: string): Promise<{ lastModified: Date } | null> {
      try {
        const head = await storage.send(new HeadObjectCommand({ Bucket: bucket.Name, Key: key }));
        return head.LastModified ? { lastModified: head.LastModified } : null;
      } catch (error: unknown) {
        if (error instanceof NotFound) return null;
        throw error;
      }
    },

    async deletePublic(key: string): Promise<void> {
      await storage.send(new DeleteObjectCommand({ Bucket: publicBucket.Name, Key: key }));
    },

    async listPrivate(): Promise<Array<StoredObject>> {
      return listObjects(bucket);
    },

    async listPublic(): Promise<Array<StoredObject>> {
      return listObjects(publicBucket);
    },
  };
}
