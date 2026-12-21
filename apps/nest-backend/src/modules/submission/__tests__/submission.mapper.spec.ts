import { describe, it, expect } from 'vitest';
import type { SubmissionStatus } from '#prisma/index';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import type { Viewer } from '#src/modules/submission/domain/submission.types.ts';
import makeSubmissionMapper from '#src/modules/submission/submission.mapper.ts';

const mapper = makeSubmissionMapper();

const author: Viewer = { id: 'user-1', systemRole: 'user' };
const moderator: Viewer = { id: 'mod-1', systemRole: 'moderator' };
const admin: Viewer = { id: 'admin-1', systemRole: 'admin' };
const stranger: Viewer = { id: 'user-2', systemRole: 'user' };

function makeRecord(overrides: Partial<SubmissionRecord> = {}): SubmissionRecord {
  return {
    id: 'submission-1',
    status: 'in_review',
    authorId: 'user-1',
    author: { id: 'user-1', name: 'Ada', banned: true },
    contributors: 'Ada, Grace',
    name: 'my-extension',
    version: '1.0.0',
    displayName: 'My Extension',
    shortDescription: 'Short',
    longDescription: 'Long',
    homepage: null,
    license: 'MIT',
    bundleHash: 'a'.repeat(64),
    lockfileHash: 'b'.repeat(64),
    processingResult: { checks: [] },
    scanResult: null,
    note: null,
    decidedById: null,
    decidedAt: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-02T00:00:00Z'),
    ...overrides,
  };
}

describe('submissionMapper.toEntity', () => {
  it('splits contributors and keeps only the public author fields', () => {
    const entity = mapper.toEntity(makeRecord());

    expect(entity.contributors).toEqual(['Ada', 'Grace']);
    expect(entity.author).toEqual({ id: 'user-1', name: 'Ada' });
    expect(entity).not.toHaveProperty('authorId');
  });

  it('maps an empty contributors column to no contributors', () => {
    expect(mapper.toEntity(makeRecord({ contributors: '' })).contributors).toEqual([]);
  });
});

describe('submissionMapper.toResponse', () => {
  it('serializes dates and keeps internal diagnostics private to reviewers', () => {
    const decidedAt = new Date('2026-12-03T10:00:00Z');
    const entity = mapper.toEntity(
      makeRecord({
        status: 'approved',
        decidedById: 'mod-1',
        decidedAt,
        note: 'ok',
        scanResult: { infected: false },
      }),
    );

    const response = mapper.toResponse(entity, author);
    expect(mapper.toResponse(entity, moderator)).toMatchObject({
      processingResult: entity.processingResult,
      scanResult: entity.scanResult,
    });

    expect(response).toEqual({
      ...entity,
      processingResult: null,
      scanResult: null,
      decidedAt: '2026-12-03T10:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
      canCancel: false,
      canDecide: false,
    });
  });

  it.each<[SubmissionStatus, boolean]>([
    ['pending', true],
    ['processing', true],
    ['in_review', true],
    ['failed', false],
    ['error', false],
    ['approved', false],
    ['rejected', false],
    ['canceled', false],
  ])('the author of a %s submission has canCancel %s', (status, canCancel) => {
    expect(mapper.toResponse(mapper.toEntity(makeRecord({ status })), author).canCancel).toBe(
      canCancel,
    );
  });

  it.each([moderator, admin, stranger])(
    '$systemRole $id who is not the author cannot cancel',
    (viewer) => {
      expect(
        mapper.toResponse(mapper.toEntity(makeRecord({ status: 'pending' })), viewer).canCancel,
      ).toBe(false);
    },
  );

  it.each<[SubmissionStatus, boolean]>([
    ['pending', false],
    ['processing', false],
    ['in_review', true],
    ['failed', false],
    ['error', false],
    ['approved', false],
    ['rejected', false],
    ['canceled', false],
  ])('a moderator viewing a %s submission has canDecide %s', (status, canDecide) => {
    expect(mapper.toResponse(mapper.toEntity(makeRecord({ status })), moderator).canDecide).toBe(
      canDecide,
    );
  });

  it('an admin may decide an in review submission', () => {
    expect(mapper.toResponse(mapper.toEntity(makeRecord()), admin).canDecide).toBe(true);
  });

  it.each([author, stranger])('a plain user $id cannot decide, even as the author', (viewer) => {
    expect(mapper.toResponse(mapper.toEntity(makeRecord()), viewer).canDecide).toBe(false);
  });
});

describe('submissionMapper.toListItemResponse', () => {
  const latest = {
    version: '0.9.0',
    publishedAt: new Date('2026-09-12T00:00:00Z'),
    bundleUrl: 'https://public.test/bundle',
  };

  it('is null for a name not in the registry', () => {
    const item = { ...mapper.toEntity(makeRecord()), existingPackage: null };

    expect(mapper.toListItemResponse(item, moderator).existingPackage).toBeNull();
  });

  it('marks the same author and serializes the latest publish date', () => {
    const item = {
      ...mapper.toEntity(makeRecord()),
      existingPackage: { author: { id: 'user-1', name: 'Ada' }, latest },
    };

    expect(mapper.toListItemResponse(item, moderator).existingPackage).toEqual({
      author: { id: 'user-1', name: 'Ada' },
      sameAuthor: true,
      latest: { ...latest, publishedAt: '2026-09-12T00:00:00.000Z' },
    });
  });

  it('is not the same author when another user owns the package', () => {
    const item = {
      ...mapper.toEntity(makeRecord()),
      existingPackage: { author: { id: 'user-2', name: 'Grace' }, latest: null },
    };

    expect(mapper.toListItemResponse(item, moderator).existingPackage).toEqual({
      author: { id: 'user-2', name: 'Grace' },
      sameAuthor: false,
      latest: null,
    });
  });
});

describe('submissionMapper.toDetailResponse', () => {
  it('adds the download URLs to the list item response', () => {
    const item = { ...mapper.toEntity(makeRecord()), existingPackage: null };
    const detail = { ...item, bundleUrl: 'https://private.test/bundle', lockfileUrl: null };

    expect(mapper.toDetailResponse(detail, moderator)).toEqual({
      ...mapper.toListItemResponse(item, moderator),
      bundleUrl: 'https://private.test/bundle',
      lockfileUrl: null,
    });
  });
});
