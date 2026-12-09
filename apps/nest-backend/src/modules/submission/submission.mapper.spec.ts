import { describe, it, expect } from 'vitest';
import type { SubmissionStatus } from '#prisma/index';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import makeSubmissionMapper from '#src/modules/submission/submission.mapper.ts';

const mapper = makeSubmissionMapper();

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
  it('carries every entity field with dates as ISO strings', () => {
    const decidedAt = new Date('2026-12-03T10:00:00Z');
    const entity = mapper.toEntity(makeRecord({ status: 'approved', decidedById: 'mod-1', decidedAt, note: 'ok' }));

    const response = mapper.toResponse(entity);

    expect(response).toEqual({
      ...entity,
      decidedAt: '2026-12-03T10:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
      canCancel: false,
      canDecide: false,
    });
  });

  it.each<[SubmissionStatus, boolean, boolean]>([
    ['pending', true, false],
    ['processing', true, false],
    ['in_review', true, true],
    ['failed', false, false],
    ['error', false, false],
    ['approved', false, false],
    ['rejected', false, false],
    ['canceled', false, false],
  ])('a %s submission has canCancel %s and canDecide %s', (status, canCancel, canDecide) => {
    const response = mapper.toResponse(mapper.toEntity(makeRecord({ status })));

    expect(response.canCancel).toBe(canCancel);
    expect(response.canDecide).toBe(canDecide);
  });
});

describe('submissionMapper.toDetailResponse', () => {
  it('adds the download URLs to the response', () => {
    const entity = mapper.toEntity(makeRecord());
    const detail = { ...entity, bundleUrl: 'https://private.test/bundle', lockfileUrl: null };

    expect(mapper.toDetailResponse(detail)).toEqual({
      ...mapper.toResponse(entity),
      bundleUrl: 'https://private.test/bundle',
      lockfileUrl: null,
    });
  });
});
