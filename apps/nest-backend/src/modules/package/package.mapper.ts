import type {
  PackageDetail,
  PackageListItem,
  PackageVersionDetail,
} from '#src/modules/package/domain/package.types.ts';
import type {
  PackageDetailResponseDto,
  PackageListItemResponseDto,
  PackageVersionResponseDto,
} from '#src/modules/package/dtos/package.response.dto.ts';

export default function packageMapper() {
  function toVersionResponse(detail: PackageVersionDetail): PackageVersionResponseDto {
    return { ...detail, publishedAt: detail.publishedAt.toISOString() };
  }

  return {
    toListItemResponse(item: PackageListItem): PackageListItemResponseDto {
      return { ...item, publishedAt: item.publishedAt.toISOString() };
    },

    toVersionResponse,

    toDetailResponse(detail: PackageDetail): PackageDetailResponseDto {
      return {
        name: detail.name,
        author: detail.author,
        latest: toVersionResponse(detail.latest),
        versions: detail.versions.map(({ version, publishedAt }) => ({
          version,
          publishedAt: publishedAt.toISOString(),
        })),
      };
    },
  };
}
