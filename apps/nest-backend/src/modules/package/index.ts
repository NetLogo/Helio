import type makePackageRepository from '#src/modules/package/database/package.repository.ts';

declare global {
  export interface Dependencies {
    packageRepository: ReturnType<typeof makePackageRepository>;
  }
}
