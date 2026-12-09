import { describe, it, expect } from 'vitest';

import rules from '#src/config/rules.ts';
import {
  PackageNameReservedError,
  PackageNameTakenError,
  PackageVersionTakenError,
} from '#src/modules/package/domain/package.errors.ts';
import type { PublishingHistory } from '#src/modules/package/domain/package.types.ts';
import {
  checkAuthorNotBanned,
  checkNameNotReserved,
  checkNameOwnership,
  checkOpenLimits,
  checkVersionFree,
} from '#src/modules/submission/domain/submission-policy.ts';
import {
  AuthorBannedError,
  NewcomerOpenLimitError,
  UnpublishedNameOpenLimitError,
} from '#src/modules/submission/domain/submission.errors.ts';

const { newcomerOpenMax, unpublishedNameOpenMax } = rules.limits.submission;

function buildHistory(overrides: Partial<PublishingHistory> = {}): PublishingHistory {
  return {
    nameOwnerId: null,
    nameHasPublished: false,
    authorHasPublished: false,
    versionTaken: false,
    ...overrides,
  };
}

const submission = { name: 'nw-ext', version: '1.0.0', authorId: 'me' };

describe('checkNameNotReserved', () => {
  it.each(['availability', 'search'])('refuses %s as a 400', (name) => {
    const result = checkNameNotReserved({ name });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toBeInstanceOf(PackageNameReservedError);
    expect(!result.ok && result.error.statusCode).toBe(400);
  });

  it('takes a name no route uses', () => {
    expect(checkNameNotReserved(submission).ok).toBe(true);
  });
});

describe('checkNameOwnership', () => {
  it("refuses another author's name", () => {
    const result = checkNameOwnership(buildHistory({ nameOwnerId: 'someone-else' }), submission);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toBeInstanceOf(PackageNameTakenError);
  });

  it('takes my own name', () => {
    expect(checkNameOwnership(buildHistory({ nameOwnerId: 'me' }), submission).ok).toBe(true);
  });

  it('takes a name with no package row', () => {
    expect(checkNameOwnership(buildHistory(), submission).ok).toBe(true);
  });
});

describe('checkVersionFree', () => {
  it('refuses a published or unpublished name@version', () => {
    const result = checkVersionFree(buildHistory({ versionTaken: true }), submission);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toBeInstanceOf(PackageVersionTakenError);
  });

  it('takes a new version of the same name', () => {
    expect(
      checkVersionFree(buildHistory({ nameOwnerId: 'me', nameHasPublished: true }), submission).ok,
    ).toBe(true);
  });
});

describe('checkOpenLimits', () => {
  it('refuses a newcomer at the open limit', () => {
    const result = checkOpenLimits(buildHistory({ nameHasPublished: true }), submission, {
      byAuthor: newcomerOpenMax,
      byName: 0,
    });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toBeInstanceOf(NewcomerOpenLimitError);
  });

  it('takes a published author at the newcomer limit', () => {
    const history = buildHistory({ authorHasPublished: true, nameHasPublished: true });

    expect(checkOpenLimits(history, submission, { byAuthor: newcomerOpenMax, byName: 0 }).ok).toBe(
      true,
    );
  });

  it('refuses an unpublished name at its open limit, whoever holds the open submissions', () => {
    const result = checkOpenLimits(buildHistory({ authorHasPublished: true }), submission, {
      byAuthor: 0,
      byName: unpublishedNameOpenMax,
    });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toBeInstanceOf(UnpublishedNameOpenLimitError);
  });

  it('always takes a published name', () => {
    const history = buildHistory({ authorHasPublished: true, nameHasPublished: true });

    expect(
      checkOpenLimits(history, submission, { byAuthor: 0, byName: unpublishedNameOpenMax + 5 }).ok,
    ).toBe(true);
  });

  it('takes a newcomer with an unpublished name below both limits', () => {
    expect(
      checkOpenLimits(buildHistory(), submission, {
        byAuthor: newcomerOpenMax - 1,
        byName: unpublishedNameOpenMax - 1,
      }).ok,
    ).toBe(true);
  });
});

describe('checkAuthorNotBanned', () => {
  it('refuses a banned author', () => {
    const result = checkAuthorNotBanned({ id: 'me', banned: true });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toBeInstanceOf(AuthorBannedError);
  });

  it.each([false, null])('takes banned %s', (banned) => {
    expect(checkAuthorNotBanned({ id: 'me', banned }).ok).toBe(true);
  });
});
