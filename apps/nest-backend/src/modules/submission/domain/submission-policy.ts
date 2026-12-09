import rules from '#src/config/rules.ts';
import { isOwnedByAnother } from '#src/modules/package/domain/package.domain.ts';
import {
  PackageNameReservedError,
  PackageNameTakenError,
  PackageVersionTakenError,
} from '#src/modules/package/domain/package.errors.ts';
import type { PublishingHistory } from '#src/modules/package/domain/package.types.ts';
import {
  AuthorBannedError,
  NewcomerOpenLimitError,
  UnpublishedNameOpenLimitError,
} from '#src/modules/submission/domain/submission.errors.ts';
import { err, ok, type Result } from '#src/shared/utils/result.ts';

export function checkNameNotReserved(submission: {
  name: string;
}): Result<void, PackageNameReservedError> {
  if (!rules.reservedPackageNames.includes(submission.name)) return ok(undefined);
  return err(new PackageNameReservedError(submission.name));
}

export function checkNameOwnership(
  history: PublishingHistory,
  submission: { name: string; authorId: string },
): Result<void, PackageNameTakenError> {
  if (!isOwnedByAnother(history.nameOwnerId, submission.authorId)) return ok(undefined);
  return err(new PackageNameTakenError(submission.name));
}

// Approve would 409 on (packageId, version); refusing at create means a moderator never reviews a version that already existed.
export function checkVersionFree(
  history: PublishingHistory,
  submission: { name: string; version: string },
): Result<void, PackageVersionTakenError> {
  if (!history.versionTaken) return ok(undefined);
  return err(new PackageVersionTakenError(submission.name, submission.version));
}

export function checkOpenLimits(
  history: PublishingHistory,
  submission: { name: string; authorId: string },
  open: { byAuthor: number; byName: number },
): Result<void, NewcomerOpenLimitError | UnpublishedNameOpenLimitError> {
  const { newcomerOpenMax, unpublishedNameOpenMax } = rules.limits.submission;
  if (!history.authorHasPublished && open.byAuthor >= newcomerOpenMax) {
    return err(new NewcomerOpenLimitError(submission.authorId, newcomerOpenMax));
  }
  if (!history.nameHasPublished && open.byName >= unpublishedNameOpenMax) {
    return err(new UnpublishedNameOpenLimitError(submission.name, unpublishedNameOpenMax));
  }
  return ok(undefined);
}

export function checkAuthorNotBanned(author: {
  id: string;
  banned: boolean | null;
}): Result<void, AuthorBannedError> {
  if (author.banned !== true) return ok(undefined);
  return err(new AuthorBannedError(author.id));
}
