import { describe, expect, it } from 'vitest';
import build from 'fast-json-stringify';
import { Value } from 'typebox/value';
import {
  publishableResponseDtoSchema,
  packageDetailResponseDtoSchema,
  packageListItemResponseDtoSchema,
  packageVersionResponseDtoSchema,
  resolveResultDtoSchema,
} from '#src/modules/package/dtos/package.response.dto.ts';
import { packagePaginatedResponseSchema } from '#src/modules/package/dtos/package.paginated.response.dto.ts';

type JsonSchema = Parameters<typeof build>[0];

const author = { id: 'user-1', name: 'Ada' };

const version = {
  name: 'gis-tools',
  version: '1.0.0',
  displayName: 'GIS Tools',
  shortDescription: 'Short',
  longDescription: 'Long',
  homepage: null,
  license: 'MIT',
  contributors: ['Ada', 'Grace'],
  publishedAt: '2026-12-01T10:00:00.000Z',
  bundleUrl: 'https://packages.example.org/objects/sha256/aaa',
  lockfileUrl: 'https://packages.example.org/objects/sha256/bbb',
};

const listItem = {
  name: 'gis-tools',
  displayName: 'GIS Tools',
  shortDescription: 'Short',
  author,
  downloads30d: 0,
  versions: ['1.1.0', '1.0.0'],
  publishedAt: '2026-12-02T00:00:00.000Z',
};

const detail = {
  name: 'gis-tools',
  author,
  latest: version,
  versions: [{ version: '1.0.0', publishedAt: '2026-12-01T10:00:00.000Z' }],
};

describe('packageVersionResponseDtoSchema', () => {
  const stringify = build(packageVersionResponseDtoSchema as unknown as JsonSchema);

  it('preserves every declared field, the version string verbatim', () => {
    expect(JSON.parse(stringify(version))).toEqual(version);
  });

  it('drops fields the schema does not declare', () => {
    expect(JSON.parse(stringify({ ...version, bundleHash: 'aaa' })).bundleHash).toBeUndefined();
  });

  it('accepts the version shape', () => {
    expect(Value.Check(packageVersionResponseDtoSchema, version)).toBe(true);
  });
});

describe('packageDetailResponseDtoSchema', () => {
  it('preserves the nested latest version and the version list', () => {
    const stringify = build(packageDetailResponseDtoSchema as unknown as JsonSchema);
    expect(JSON.parse(stringify(detail))).toEqual(detail);
  });

  it('accepts the detail shape', () => {
    expect(Value.Check(packageDetailResponseDtoSchema, detail)).toBe(true);
  });
});

describe('packagePaginatedResponseSchema', () => {
  it('preserves the page fields and each list item', () => {
    const page = { count: 1, limit: 20, page: 0, data: [listItem] };
    const stringify = build(packagePaginatedResponseSchema as unknown as JsonSchema);
    expect(JSON.parse(stringify(page))).toEqual(page);
  });

  it('accepts the list item shape', () => {
    expect(Value.Check(packageListItemResponseDtoSchema, listItem)).toBe(true);
  });
});

describe('publishableResponseDtoSchema', () => {
  it.each([
    { name: 'available' },
    { name: 'owned', version: 'free' },
    { name: 'taken', version: 'taken' },
  ])('accepts %o', (publishable) => {
    expect(Value.Check(publishableResponseDtoSchema, publishable)).toBe(true);
  });

  it('rejects a name state the service never returns', () => {
    expect(Value.Check(publishableResponseDtoSchema, { name: 'free' })).toBe(false);
  });

  it('rejects a name-only state in the version field', () => {
    expect(Value.Check(publishableResponseDtoSchema, { name: 'owned', version: 'owned' })).toBe(
      false,
    );
  });
});

describe('resolveResultDtoSchema', () => {
  const request = { name: version.name, version: null };
  const resolved = {
    version: version.version,
    bundleUrl: version.bundleUrl,
    lockfileUrl: version.lockfileUrl,
  };

  it('requires download details for published results', () => {
    const result = { ...request, status: 'published' };
    expect(Value.Check(resolveResultDtoSchema, result)).toBe(false);
    expect(Value.Check(resolveResultDtoSchema, { ...result, resolved })).toBe(true);
  });

  it.each(['unknown', 'unpublished'])('excludes download details for %s results', (status) => {
    const result = { ...request, status };
    expect(Value.Check(resolveResultDtoSchema, result)).toBe(true);
    expect(Value.Check(resolveResultDtoSchema, { ...result, resolved })).toBe(false);
  });
});
