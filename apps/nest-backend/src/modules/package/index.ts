import type makePackageRepository from '#src/modules/package/database/package.repository.ts';
import type packageMapper from '#src/modules/package/package.mapper.ts';
import type makePackageService from '#src/modules/package/package.service.ts';
import type makeListPackagesQuery from '#src/modules/package/queries/list-packages.query.ts';

declare global {
  export interface Dependencies {
    packageRepository: ReturnType<typeof makePackageRepository>;
    packageService: ReturnType<typeof makePackageService>;
    listPackagesQuery: ReturnType<typeof makeListPackagesQuery>;
    packageMapper: ReturnType<typeof packageMapper>;
  }
}
