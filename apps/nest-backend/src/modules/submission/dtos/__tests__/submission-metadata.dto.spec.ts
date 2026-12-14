import { describe, expect, it } from 'vitest';
import rules from '#src/config/rules.ts';
import { parseSubmissionMetadata } from '#src/modules/submission/dtos/submission-metadata.dto.ts';
import { ArgumentInvalidException } from '#src/shared/exceptions/index.ts';

const valid = {
  name: 'gis-tools',
  version: '1.0.0',
  displayName: 'GIS Tools',
  shortDescription: 'Short',
  longDescription: 'Long',
  contributors: ['Ada', 'Grace'],
  homepage: 'https://example.org',
  license: 'MIT',
};

function parse(metadata: unknown) {
  return () => parseSubmissionMetadata(JSON.stringify(metadata));
}

describe('parseSubmissionMetadata', () => {
  it('returns valid metadata unchanged', () => {
    expect(parse(valid)()).toEqual(valid);
  });

  it('accepts a missing homepage', () => {
    const { homepage: _homepage, ...withoutHomepage } = valid;
    expect(parse(withoutHomepage)()).toEqual(withoutHomepage);
  });

  it('normalizes a two part version', () => {
    expect(parse({ ...valid, version: '1.0' })().version).toBe('1.0.0');
  });

  it('refuses text that is not JSON', () => {
    expect(() => parseSubmissionMetadata('{name:')).toThrow(ArgumentInvalidException);
  });

  it.each([['status'], ['authorId'], ['lockfileHash']])('rejects an undeclared %s key', (key) => {
    expect(parse({ ...valid, [key]: 'x' })).toThrow(ArgumentInvalidException);
  });

  it.each([
    ['an uppercase name', { ...valid, name: 'GIS-tools' }],
    ['an unparseable version', { ...valid, version: 'one' }],
    ['a one part version', { ...valid, version: '1' }],
    ['a leading zero version', { ...valid, version: '01.2.0' }],
    ['a suffixed version', { ...valid, version: '1.0.0-beta' }],
    ['a padded version', { ...valid, version: ' 1.0' }],
    ['a missing license', { ...valid, license: undefined }],
    ['a javascript: homepage', { ...valid, homepage: 'javascript:alert(1)' }],
    ['a data: homepage', { ...valid, homepage: 'data:text/html,x' }],
    ['a comma in a contributor name', { ...valid, contributors: ['Ada, Grace'] }],
    [
      'a name over its length limit',
      { ...valid, name: 'a'.repeat(rules.limits.package.nameMaxLength + 1) },
    ],
    [
      'a short description over its length limit',
      {
        ...valid,
        shortDescription: 'a'.repeat(rules.limits.package.shortDescriptionMaxLength + 1),
      },
    ],
    [
      'too many contributors',
      {
        ...valid,
        contributors: Array.from(
          { length: rules.limits.package.maxContributors + 1 },
          (_, i) => `c${i}`,
        ),
      },
    ],
  ])('refuses %s with a 400', (_case, metadata) => {
    expect(parse(metadata)).toThrow(ArgumentInvalidException);
  });

  it('names the offending field in the message', () => {
    expect(parse({ ...valid, name: 'GIS' })).toThrow(/metadata\/name/);
  });
});
