import { describe, it, expect } from 'vitest';

import type { Submission } from '#prisma/index';
import {
  newSubmission,
  toPublishInput,
} from '#src/modules/submission/domain/submission-factory.ts';
import type { NewSubmissionInput } from '#src/modules/submission/domain/submission.types.ts';
import { UnexpectedBehaviorException } from '#src/shared/exceptions/index.ts';

const input: NewSubmissionInput = {
  name: 'nw-ext',
  version: '1.0.0',
  displayName: 'Network',
  shortDescription: 'Network tools',
  longDescription: 'Network tools for NetLogo',
  contributors: ['Ada Lovelace', 'Alan Turing'],
  license: 'MIT',
};

function buildRecord(overrides: Partial<Submission> = {}): Submission {
  return {
    id: 'sub-1',
    status: 'approved',
    authorId: 'author-1',
    contributors: 'Ada Lovelace, Alan Turing',
    name: 'nw-ext',
    version: '1.0.0',
    displayName: 'Network',
    shortDescription: 'Network tools',
    longDescription: 'Network tools for NetLogo',
    homepage: null,
    license: 'MIT',
    bundleHash: 'a'.repeat(64),
    lockfileHash: 'b'.repeat(64),
    processingResult: null,
    scanResult: null,
    note: null,
    decidedById: 'moderator-1',
    decidedAt: new Date('2026-12-01T00:00:00Z'),
    createdAt: new Date('2026-11-30T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  };
}

describe('newSubmission', () => {
  it('joins the contributors into the stored column', () => {
    expect(newSubmission('author-1', input, 'a'.repeat(64)).contributors).toBe(
      'Ada Lovelace, Alan Turing',
    );
  });

  it('stores a missing homepage as null', () => {
    expect(newSubmission('author-1', input, 'a'.repeat(64)).homepage).toBeNull();
  });

  it('keeps a given homepage', () => {
    const created = newSubmission(
      'author-1',
      { ...input, homepage: 'https://example.org' },
      'a'.repeat(64),
    );

    expect(created.homepage).toBe('https://example.org');
  });

  it('sets the author and the bundle, and leaves the status to the schema default', () => {
    const created = newSubmission('author-1', input, 'a'.repeat(64));

    expect(created).toMatchObject({
      authorId: 'author-1',
      bundleHash: 'a'.repeat(64),
      name: 'nw-ext',
    });
    expect(created.status).toBeUndefined();
    expect(created.id).toEqual(expect.any(String));
  });

  it('drops metadata keys the input type does not declare', () => {
    const smuggled = {
      ...input,
      id: 'chosen-id',
      authorId: 'someone-else',
      status: 'in_review',
      lockfileHash: 'b'.repeat(64),
      decidedById: 'moderator-1',
    };

    const created = newSubmission('author-1', smuggled, 'a'.repeat(64));

    expect(created.authorId).toBe('author-1');
    expect(created.id).not.toBe('chosen-id');
    expect(created.status).toBeUndefined();
    expect(created.lockfileHash).toBeUndefined();
    expect(created.decidedById).toBeUndefined();
  });
});

describe('toPublishInput', () => {
  it('copies the published fields from the approved record', () => {
    expect(toPublishInput(buildRecord())).toEqual({
      submissionId: 'sub-1',
      authorId: 'author-1',
      name: 'nw-ext',
      version: '1.0.0',
      displayName: 'Network',
      shortDescription: 'Network tools',
      longDescription: 'Network tools for NetLogo',
      contributors: 'Ada Lovelace, Alan Turing',
      homepage: null,
      license: 'MIT',
      bundleHash: 'a'.repeat(64),
      lockfileHash: 'b'.repeat(64),
    });
  });

  it('throws a server error for a record without a lockfile', () => {
    expect(() => toPublishInput(buildRecord({ lockfileHash: null }))).toThrow(
      UnexpectedBehaviorException,
    );
  });
});
