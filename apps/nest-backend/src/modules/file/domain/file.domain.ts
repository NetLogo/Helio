import type { FileEntity } from '#src/modules/file/domain/file.types.ts';
import {
  FileTooLargeError,
  FileTypeNotAllowedError,
} from '#src/modules/file/domain/file.errors.ts';
import { createStorageKey, sanitizeFilename } from '#src/shared/storage/utils.ts';
import rules from '#src/config/rules.ts';

export default function fileDomain() {
  return {
    createFile(props: {
      buffer: Buffer;
      filename: string;
      contentType: string;
      pathPrefix?: string;
      userId?: string;
    }): FileEntity {
      const allowedContentTypes = rules.limits.fileUpload.allowedContentTypes;
      if (
        allowedContentTypes &&
        allowedContentTypes.length > 0 &&
        !allowedContentTypes.includes(props.contentType)
      ) {
        throw new FileTypeNotAllowedError(props.contentType);
      }

      const maxSize = rules.limits.fileUpload.maxSizeBytes;
      if (props.buffer.length > maxSize) {
        throw new FileTooLargeError(props.buffer.length, maxSize);
      }

      return {
        key: createStorageKey(props.filename, props.pathPrefix ?? ''),
        contentType: props.contentType,
        sizeBytes: BigInt(props.buffer.length),
        blob: props.buffer,
        metadata: {
          filename: sanitizeFilename(props.filename),
          userId: props.userId,
          createdAt: new Date().toISOString(),
        },
      };
    },
  };
}
