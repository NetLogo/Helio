import { splitContributors } from '#src/modules/package/domain/package.domain.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import { canTransition } from '#src/modules/submission/domain/submission-state.ts';
import type {
  SubmissionDetail,
  SubmissionEntity,
  SubmissionListItem,
  Viewer,
} from '#src/modules/submission/domain/submission.types.ts';
import type {
  SubmissionDetailResponseDto,
  SubmissionListItemResponseDto,
  SubmissionResponseDto,
} from '#src/modules/submission/dtos/submission.response.dto.ts';

function canModerate(viewer: Viewer): boolean {
  return viewer.systemRole === 'moderator' || viewer.systemRole === 'admin';
}

export default function makeSubmissionMapper() {
  function toResponse(entity: SubmissionEntity, viewer: Viewer): SubmissionResponseDto {
    return {
      ...entity,
      ...(!canModerate(viewer) && { processingResult: null, scanResult: null }),
      decidedAt: entity.decidedAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
      canCancel: entity.author.id === viewer.id && canTransition(entity.status, 'canceled'),
      canDecide:
        canModerate(viewer) &&
        canTransition(entity.status, 'approved') &&
        canTransition(entity.status, 'rejected'),
    };
  }

  function toListItemResponse(
    item: SubmissionListItem,
    viewer: Viewer,
  ): SubmissionListItemResponseDto {
    const { existingPackage, ...entity } = item;
    return {
      ...toResponse(entity, viewer),
      existingPackage: existingPackage && {
        author: existingPackage.author,
        sameAuthor: existingPackage.author.id === entity.author.id,
        latest: existingPackage.latest && {
          ...existingPackage.latest,
          publishedAt: existingPackage.latest.publishedAt.toISOString(),
        },
      },
    };
  }

  return {
    toEntity(record: SubmissionRecord): SubmissionEntity {
      return {
        id: record.id,
        status: record.status,
        author: { id: record.author.id, name: record.author.name },
        name: record.name,
        version: record.version,
        displayName: record.displayName,
        shortDescription: record.shortDescription,
        longDescription: record.longDescription,
        contributors: splitContributors(record.contributors),
        homepage: record.homepage,
        license: record.license,
        bundleHash: record.bundleHash,
        lockfileHash: record.lockfileHash,
        processingResult: record.processingResult,
        scanResult: record.scanResult,
        note: record.note,
        decidedById: record.decidedById,
        decidedAt: record.decidedAt,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
    },

    toResponse,

    toListItemResponse,

    toDetailResponse(detail: SubmissionDetail, viewer: Viewer): SubmissionDetailResponseDto {
      const { bundleUrl, lockfileUrl, ...item } = detail;
      return {
        ...toListItemResponse(item, viewer),
        bundleUrl,
        lockfileUrl,
      };
    },
  };
}
