import type makePackageRepository from '#src/modules/package/database/package.repository.ts';
import type makePackageService from '#src/modules/package/package.service.ts';

declare global {
  export interface Dependencies {
    packageRepository: ReturnType<typeof makePackageRepository>;
    packageService: ReturnType<typeof makePackageService>;
  }
}
