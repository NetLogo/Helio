import { describe, it, expect } from 'vitest';
import fileDomain from '#src/modules/file/domain/file.domain.ts';
import {
  FileTooLargeError,
  FileTypeNotAllowedError,
} from '#src/modules/file/domain/file.errors.ts';
import rules from '#src/config/rules.ts';

const MAX_FILE_SIZE = rules.limits.fileUpload.maxSizeBytes;

const domain = fileDomain();

describe('fileDomain', () => {
  describe('createFile', () => {
    it('builds the entity from the buffer with a sanitized filename', () => {
      const file = domain.createFile({
        buffer: Buffer.from('test') as Buffer<ArrayBuffer>,
        filename: 'bundle.zip',
        contentType: 'application/zip',
      });

      expect(file.metadata.filename).toBe('bundle.zip');
      expect(file.sizeBytes).toBe(BigInt(4));
      expect(file.contentType).toBe('application/zip');
    });

    it('places the key under pathPrefix', () => {
      const file = domain.createFile({
        buffer: Buffer.from('zip') as Buffer<ArrayBuffer>,
        filename: 'a.zip',
        contentType: 'application/zip',
        pathPrefix: 'bundles',
      });

      expect(file.key.startsWith('bundles/')).toBe(true);
    });

    it('throws FileTooLargeError for oversized file', () => {
      const buffer = Buffer.alloc(MAX_FILE_SIZE + 1) as Buffer<ArrayBuffer>;
      expect(() =>
        domain.createFile({ buffer, filename: 'big.bin', contentType: 'application/octet-stream' }),
      ).toThrow(FileTooLargeError);
    });

    it('throws FileTypeNotAllowedError for disallowed type', () => {
      expect(() =>
        domain.createFile({
          buffer: Buffer.from('test') as Buffer<ArrayBuffer>,
          filename: 'bad.exe',
          contentType: 'application/x-executable',
        }),
      ).toThrow(FileTypeNotAllowedError);
    });
  });
});
