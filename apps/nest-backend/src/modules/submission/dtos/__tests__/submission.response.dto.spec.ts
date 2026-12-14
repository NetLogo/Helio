import { describe, expect, it } from 'vitest';
import build from 'fast-json-stringify';
import { Value } from 'typebox/value';
import {
  submissionDetailResponseDtoSchema,
  submissionResponseDtoSchema,
} from '#src/modules/submission/dtos/submission.response.dto.ts';
import { submissionPaginatedResponseSchema } from '#src/modules/submission/dtos/submission.paginated.response.dto.ts';
import {
  approveSubmissionBodySchema,
  rejectSubmissionBodySchema,
  submissionListQuerySchema,
} from '#src/modules/submission/submission.schemas.ts';

type JsonSchema = Parameters<typeof build>[0];

const submission = {
  id: 'submission-1',
  status: 'in_review',
  author: { id: 'user-1', name: null },
  name: 'gis-tools',
  version: '1.0.0',
  displayName: 'GIS Tools',
  shortDescription: 'Short',
  longDescription: 'Long',
  contributors: ['Ada', 'Grace'],
  homepage: null,
  license: 'MIT',
  bundleHash: 'a'.repeat(64),
  lockfileHash: null,
  processingResult: { checks: [{ name: 'manifest', ok: true }] },
  scanResult: null,
  note: null,
  decidedById: null,
  decidedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
  canCancel: true,
  canDecide: false,
};

const update = {
  ...submission,
  existingPackage: {
    author: { id: 'user-1', name: null },
    sameAuthor: true,
    latest: {
      version: '0.9.0',
      publishedAt: '2026-09-12T00:00:00.000Z',
      bundleUrl: 'https://public.test/bundle',
    },
  },
};

const detail = { ...update, bundleUrl: 'https://private.test/bundle', lockfileUrl: null };

describe('submissionResponseDtoSchema', () => {
  const stringify = build(submissionResponseDtoSchema as unknown as JsonSchema);

  it('preserves every declared field, the free form results included', () => {
    expect(JSON.parse(stringify(submission))).toEqual(submission);
  });

  it('drops fields the schema does not declare', () => {
    expect(JSON.parse(stringify({ ...submission, authorId: 'user-1' })).authorId).toBeUndefined();
  });

  it('accepts the response shape', () => {
    expect(Value.Check(submissionResponseDtoSchema, submission)).toBe(true);
  });

  it('refuses a status the database does not have', () => {
    expect(Value.Check(submissionResponseDtoSchema, { ...submission, status: 'draft' })).toBe(
      false,
    );
  });
});

describe('submissionDetailResponseDtoSchema', () => {
  it('preserves the download URLs, a missing lockfile as null', () => {
    const stringify = build(submissionDetailResponseDtoSchema as unknown as JsonSchema);
    expect(JSON.parse(stringify(detail))).toEqual(detail);
  });

  it('accepts the detail shape', () => {
    expect(Value.Check(submissionDetailResponseDtoSchema, detail)).toBe(true);
  });
});

describe('submissionPaginatedResponseSchema', () => {
  it('preserves the page fields and each submission', () => {
    const page = {
      count: 2,
      limit: 20,
      page: 0,
      data: [update, { ...submission, existingPackage: null }],
    };
    const stringify = build(submissionPaginatedResponseSchema as unknown as JsonSchema);
    expect(JSON.parse(stringify(page))).toEqual(page);
  });
});

describe('submission request schemas', () => {
  it('accepts either order and refuses anything else', () => {
    expect(Value.Check(submissionListQuerySchema, { order: 'asc' })).toBe(true);
    expect(Value.Check(submissionListQuerySchema, { order: 'desc' })).toBe(true);
    expect(Value.Check(submissionListQuerySchema, { order: 'oldest' })).toBe(false);
  });

  it('accepts a status filter and refuses an unknown one', () => {
    expect(Value.Check(submissionListQuerySchema, { status: 'in_review' })).toBe(true);
    expect(Value.Check(submissionListQuerySchema, { status: 'draft' })).toBe(false);
  });

  it.each([null, {}, { note: 'Looks good' }])('approve accepts %o', (body) => {
    expect(Value.Check(approveSubmissionBodySchema, body)).toBe(true);
  });

  it.each([null, {}, { note: '' }])('reject refuses %o', (body) => {
    expect(Value.Check(rejectSubmissionBodySchema, body)).toBe(false);
  });

  it('reject accepts a note', () => {
    expect(Value.Check(rejectSubmissionBodySchema, { note: 'Missing license file' })).toBe(true);
  });
});
