import env from '#src/config/env.ts';
import type fileDomain from '#src/modules/file/domain/file.domain.ts';
import { asValue, type Resolver } from 'awilix';

declare global {
  export interface Dependencies {
    fileDomain: ReturnType<typeof fileDomain>;
    fileService: ReturnType<typeof import('#src/modules/file/file.service.ts').default>;
    fileReconcilerService: ReturnType<
      typeof import('#src/modules/file/file-reconciler.service.ts').default
    >;
    publicBucketUrl: string;
  }
}

export function makeFileDependencies(): {
  publicBucketUrl: Resolver<string>;
} {
  return {
    publicBucketUrl: asValue(env.storage.buckets.public.url),
  };
}
