import { splitContributors } from '#src/modules/package/domain/package.domain.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import { canTransition } from '#src/modules/submission/domain/submission-state.ts';
import type { SubmissionDetail, SubmissionEntity } from '#src/modules/submission/domain/submission.types.ts';

export type SubmissionResponse = Omit<SubmissionEntity, 'decidedAt' | 'createdAt' | 'updatedAt'> & {
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // From the state table only: the routes still decide who may act, these only drive the frontend's buttons.
  canCancel: boolean;
  canDecide: boolean;
};

export type SubmissionDetailResponse = SubmissionResponse & { bundleUrl: string; lockfileUrl: string | null };

export default function makeSubmissionMapper() {
  function toResponse(entity: SubmissionEntity): SubmissionResponse {
    return {
      ...entity,
      decidedAt: entity.decidedAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
      canCancel: canTransition(entity.status, 'canceled'),
      canDecide: canTransition(entity.status, 'approved') && canTransition(entity.status, 'rejected'),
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

    toDetailResponse(detail: SubmissionDetail): SubmissionDetailResponse {
      return { ...toResponse(detail), bundleUrl: detail.bundleUrl, lockfileUrl: detail.lockfileUrl };
    },
  };
}
