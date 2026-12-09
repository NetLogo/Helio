import { describe, expect, it } from 'vitest';
import build from 'fast-json-stringify';
import { Value } from 'typebox/value';
import {
  packageAvailabilityResponseDtoSchema,
  packageDetailResponseDtoSchema,
  packageListItemResponseDtoSchema,
  packageVersionResponseDtoSchema,
} from '#src/modules/package/dtos/package.response.dto.ts';
import { packagePaginatedResponseSchema } from '#src/modules/package/dtos/package.paginated.response.dto.ts';

type JsonSchema = Parameters<typeof build>[0];

const author = { id: 'user-1', name: 'Ada' };

const version = {
  name: 'gis-tools',
  version: '1.0',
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
  versions: ['1.1', '1.0'],
  publishedAt: '2026-12-02T00:00:00.000Z',
};

const detail = {
  name: 'gis-tools',
  author,
  latest: version,
  versions: [{ version: '1.0', publishedAt: '2026-12-01T10:00:00.000Z' }],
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

describe('packageAvailabilityResponseDtoSchema', () => {
  it.each([{ name: 'available' }, { name: 'owned', version: 'free' }, { name: 'taken', version: 'taken' }])(
    'accepts %o',
    (availability) => {
      expect(Value.Check(packageAvailabilityResponseDtoSchema, availability)).toBe(true);
    },
  );

  it('rejects a name state the service never returns', () => {
    expect(Value.Check(packageAvailabilityResponseDtoSchema, { name: 'free' })).toBe(false);
  });
});
