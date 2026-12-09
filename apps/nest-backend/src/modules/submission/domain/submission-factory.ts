import type { Prisma, Submission } from '#prisma/index';
import { joinContributors } from '#src/modules/package/domain/package.domain.ts';
import type { PublishInput } from '#src/modules/package/domain/package.types.ts';
import type { NewSubmissionInput } from '#src/modules/submission/domain/submission.types.ts';
import { UnexpectedBehaviorException } from '#src/shared/exceptions/index.ts';
import { newId } from '#src/shared/utils/id.ts';

// status is left to the schema default, pending
export function newSubmission(
  authorId: string,
  input: NewSubmissionInput,
  bundleHash: string,
): Prisma.SubmissionUncheckedCreateInput {
  return {
    id: newId(),
    authorId,
    ...input,
    homepage: input.homepage ?? null,
    contributors: joinContributors(input.contributors),
    bundleHash,
  };
}

export function toPublishInput(record: Submission): PublishInput {
  // Narrows the type only: in_review is reached from processing with a lockfile, and approved only from in_review.
  // Reaching this is a server bug, so a 500, not a 409.
  if (!record.lockfileHash) throw new UnexpectedBehaviorException(`approved submission ${record.id} has no lockfile`);
  return {
    submissionId: record.id,
    authorId: record.authorId,
    name: record.name,
    version: record.version,
    displayName: record.displayName,
    shortDescription: record.shortDescription,
    longDescription: record.longDescription,
    contributors: record.contributors,
    homepage: record.homepage,
    license: record.license,
    bundleHash: record.bundleHash,
    lockfileHash: record.lockfileHash,
  };
}
