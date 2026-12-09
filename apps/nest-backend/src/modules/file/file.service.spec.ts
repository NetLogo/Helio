import { createHash } from 'node:crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('#src/shared/storage/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#src/shared/storage/index.ts')>();
  return { ...actual, getSignedUrl: vi.fn(async () => 'https://signed.example.com/signed-url') };
});

import makeFileService from '#src/modules/file/file.service.ts';
import fileDomain from '#src/modules/file/domain/file.domain.ts';
import { FileNotFoundError, FileTooLargeError } from '#src/modules/file/domain/file.errors.ts';
import { parseMetadata } from '#src/modules/file/domain/file.types.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import { getSignedUrl, NotFound } from '#src/shared/storage/index.ts';
import rules from '#src/config/rules.ts';

const sha256 = (data: string) => createHash('sha256').update(data).digest('hex');

describe('fileService', () => {
  const storage = { send: vi.fn() };
  const bucket = { Name: 'private-bucket' };
  const publicBucket = { Name: 'public-bucket' };
  const domain = fileDomain();

  const service = makeFileService({
    fileDomain: domain,
    storage,
    bucket,
    publicBucket,
    publicBucketUrl: 'https://packages.example.com',
  } as never);

  const sentInputs = () => storage.send.mock.calls.map(([command]) => command.input);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('store', () => {
    it('keys the private object by the SHA-256 of its bytes', async () => {
      storage.send.mockResolvedValue({});

      const { hash } = await service.store(Buffer.from('bundle'), 'application/zip');

      expect(hash).toBe(sha256('bundle'));
      expect(sentInputs()).toEqual([
        expect.objectContaining({
          Bucket: 'private-bucket',
          Key: generateObjectKey(hash),
          ContentType: 'application/zip',
        }),
      ]);
    });

    it('gives the same bytes twice one key and the same hash', async () => {
      storage.send.mockResolvedValue({});

      const first = await service.store(Buffer.from('same'), 'application/zip');
      const second = await service.store(Buffer.from('same'), 'application/zip');

      expect(second.hash).toBe(first.hash);
      const keys = new Set(sentInputs().map((input) => input.Key));
      expect(keys).toEqual(new Set([generateObjectKey(first.hash)]));
    });

    it('never puts different bytes on one key', async () => {
      storage.send.mockResolvedValue({});

      const a = await service.store(Buffer.from('a'), 'application/zip');
      const b = await service.store(Buffer.from('b'), 'application/zip');

      expect(a.hash).not.toBe(b.hash);
      expect(sentInputs()[0].Key).not.toBe(sentInputs()[1].Key);
    });

    it('writes metadata that download and getMetadata can parse, named by the hash', async () => {
      storage.send.mockResolvedValue({});

      const { hash } = await service.store(Buffer.from('bundle'), 'application/zip');

      const [input] = sentInputs();
      expect(parseMetadata(input.Key, input.Metadata).filename).toBe(hash);
    });
  });

  describe('upload', () => {
    it('stores the validated file by content hash', async () => {
      storage.send.mockResolvedValue({});

      const { hash } = await service.upload({
        filename: 'm.zip',
        buffer: Buffer.from('data') as Buffer<ArrayBuffer>,
        contentType: 'application/zip',
      });

      expect(hash).toBe(sha256('data'));
      expect(sentInputs()[0].Key).toBe(generateObjectKey(hash));
    });

    it('rejects an oversized file before writing anything', async () => {
      const buffer = Buffer.alloc(rules.limits.fileUpload.maxSizeBytes + 1) as Buffer<ArrayBuffer>;

      await expect(
        service.upload({ filename: 'big.zip', buffer, contentType: 'application/zip' }),
      ).rejects.toThrow(FileTooLargeError);
      expect(storage.send).not.toHaveBeenCalled();
    });
  });

  describe('getMetadata', () => {
    it('returns metadata for existing file', async () => {
      storage.send.mockResolvedValue({
        ContentType: 'application/zip',
        ContentLength: 42,
        Metadata: { filename: 'a.zip', createdat: new Date().toISOString() },
      });

      const info = await service.getMetadata('objects/sha256/abc');

      expect(info.contentType).toBe('application/zip');
      expect(info.sizeBytes).toBe(BigInt(42));
      expect(info.metadata.filename).toBe('a.zip');
    });

    it('throws FileNotFoundError when metadata marks deleted', async () => {
      storage.send.mockResolvedValue({
        Metadata: {
          filename: 'a.zip',
          createdat: new Date().toISOString(),
          deletedat: new Date().toISOString(),
        },
      });

      await expect(service.getMetadata('objects/sha256/abc')).rejects.toThrow(FileNotFoundError);
    });
  });

  describe('getPublicUrl', () => {
    it('joins the key onto the public bucket URL without touching storage', () => {
      const key = generateObjectKey(sha256('bundle'));

      expect(service.getPublicUrl(key)).toBe(`https://packages.example.com/${key}`);
      expect(storage.send).not.toHaveBeenCalled();
    });
  });

  describe('getUrl', () => {
    it('presigns a read on the private bucket with a readable download name', async () => {
      const key = generateObjectKey(sha256('bundle'));

      const url = await service.getUrl(key, { downloadName: 'wolf-sheep-1.0.0.zip' });

      expect(url).toBe('https://signed.example.com/signed-url');
      const command = vi.mocked(getSignedUrl).mock.calls[0]![1] as { input: unknown };
      expect(command.input).toEqual({
        Bucket: 'private-bucket',
        Key: key,
        ResponseContentDisposition: 'attachment; filename="wolf-sheep-1.0.0.zip"',
      });
    });
  });

  describe('copyToPublic', () => {
    it('copies the same key into the public bucket as a named attachment', async () => {
      storage.send.mockResolvedValue({});
      const key = generateObjectKey(sha256('bundle'));

      await service.copyToPublic(key, {
        contentType: 'application/zip',
        downloadName: 'wolf-sheep-1.0.0.zip',
      });

      expect(sentInputs()).toEqual([
        expect.objectContaining({
          Bucket: 'public-bucket',
          Key: key,
          CopySource: `private-bucket/${encodeURIComponent(key)}`,
          MetadataDirective: 'REPLACE',
          ContentType: 'application/zip',
          ContentDisposition: 'attachment; filename="wolf-sheep-1.0.0.zip"',
        }),
      ]);
    });
  });

  describe('existsPublic', () => {
    it('is true when the public object exists', async () => {
      storage.send.mockResolvedValue({});

      await expect(service.existsPublic('objects/sha256/abc')).resolves.toBe(true);
      expect(sentInputs()[0].Bucket).toBe('public-bucket');
    });

    it('maps NotFound to false', async () => {
      storage.send.mockRejectedValue(new NotFound({ message: 'NotFound', $metadata: {} }));

      await expect(service.existsPublic('objects/sha256/abc')).resolves.toBe(false);
    });

    it('rethrows any other storage error', async () => {
      const failure = new Error('connection reset');
      storage.send.mockRejectedValue(failure);

      await expect(service.existsPublic('objects/sha256/abc')).rejects.toBe(failure);
    });
  });

  describe('headPrivate', () => {
    const lastModified = new Date('2026-12-01T00:00:00Z');

    it('reads the last modified time from the private bucket', async () => {
      storage.send.mockResolvedValue({ LastModified: lastModified });

      await expect(service.headPrivate('objects/sha256/abc')).resolves.toEqual({ lastModified });
      expect(sentInputs()).toEqual([{ Bucket: 'private-bucket', Key: 'objects/sha256/abc' }]);
    });

    it('maps NotFound to null', async () => {
      storage.send.mockRejectedValue(new NotFound({ message: 'NotFound', $metadata: {} }));

      await expect(service.headPrivate('objects/sha256/abc')).resolves.toBeNull();
    });

    it('rethrows any other storage error', async () => {
      const failure = new Error('connection reset');
      storage.send.mockRejectedValue(failure);

      await expect(service.headPrivate('objects/sha256/abc')).rejects.toBe(failure);
    });
  });

  describe('deletePublic', () => {
    it('deletes the key from the public bucket only', async () => {
      storage.send.mockResolvedValue({});

      await service.deletePublic('objects/sha256/abc');

      expect(sentInputs()).toEqual([{ Bucket: 'public-bucket', Key: 'objects/sha256/abc' }]);
    });
  });

  describe('listing', () => {
    const first = sha256('first');
    const second = sha256('second');
    const lastModified = new Date('2026-12-01T00:00:00Z');

    it('follows continuation tokens across pages of the private bucket', async () => {
      storage.send
        .mockResolvedValueOnce({
          Contents: [{ Key: generateObjectKey(first), LastModified: lastModified }],
          IsTruncated: true,
          NextContinuationToken: 'page-2',
        })
        .mockResolvedValueOnce({
          Contents: [{ Key: generateObjectKey(second), LastModified: lastModified }],
          IsTruncated: false,
        });

      const objects = await service.listPrivate();

      expect(objects).toEqual([
        { hash: first, lastModified },
        { hash: second, lastModified },
      ]);
      expect(sentInputs()).toEqual([
        { Bucket: 'private-bucket', Prefix: 'objects/sha256/', ContinuationToken: undefined },
        { Bucket: 'private-bucket', Prefix: 'objects/sha256/', ContinuationToken: 'page-2' },
      ]);
    });

    it('lists the public bucket and skips keys that are not content hashes', async () => {
      storage.send.mockResolvedValueOnce({
        Contents: [
          { Key: generateObjectKey(first), LastModified: lastModified },
          { Key: 'objects/sha256/not-a-hash', LastModified: lastModified },
        ],
        IsTruncated: false,
      });

      const objects = await service.listPublic();

      expect(objects).toEqual([{ hash: first, lastModified }]);
      expect(sentInputs()[0].Bucket).toBe('public-bucket');
    });

    it('returns nothing for an empty bucket', async () => {
      storage.send.mockResolvedValueOnce({ IsTruncated: false });

      await expect(service.listPrivate()).resolves.toEqual([]);
    });
  });
});
