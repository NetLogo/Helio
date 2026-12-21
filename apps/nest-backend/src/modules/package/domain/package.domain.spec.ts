import { describe, it, expect } from 'vitest';

import {
  PACKAGE_NAME_PATTERN,
  LOCKFILE_DOWNLOAD_NAME,
  describeNameOwnership,
  generateBundleDownloadName,
  joinContributors,
  normalizePackageVersion,
  splitContributors,
} from '#src/modules/package/domain/package.domain.ts';

const namePattern = new RegExp(PACKAGE_NAME_PATTERN);

describe('PACKAGE_NAME_PATTERN', () => {
  it.each(['nw-ext', 'nw2', 'a', 'nw_ext', 'nw_2-tools', 'gis-2-tools'])('takes %s', (name) => {
    expect(namePattern.test(name)).toBe(true);
  });

  it.each([
    'NW-Ext',
    '-nw',
    'nw-',
    'nw--ext',
    'nw ext',
    'nw/ext',
    'nw%20',
    '2nw',
    '_nw',
    'nw_',
    'nw__ext',
    'nw-_ext',
    'nw_-ext',
    'nw#ext',
    'nw.ext',
    'né',
    '',
  ])('refuses %j', (name) => {
    expect(namePattern.test(name)).toBe(false);
  });

  it('takes only names a browser leaves unencoded', () => {
    for (const name of ['nw-ext', 'nw2', 'gis-2-tools']) {
      expect(encodeURIComponent(name)).toBe(name);
    }
  });
});

describe('normalizePackageVersion', () => {
  it.each([
    ['1.0', '1.0.0'],
    ['0.0', '0.0.0'],
    ['1.0.0', '1.0.0'],
    ['10.20.30', '10.20.30'],
  ])('turns %s into %s', (input, canonical) => {
    expect(normalizePackageVersion(input)).toBe(canonical);
  });

  it.each([
    '1',
    '01.2.0',
    '1.02',
    '1.0.00',
    '1.0.0-beta',
    '1.0-rc.1',
    '1.0.0+build.5',
    '1.0.0.1',
    ' 1.0',
    '1.0 ',
    '1.0\n',
    'v1.0',
    '1.x',
    '.1.0',
    '1.',
    '1.0/2',
    '',
  ])('refuses %j', (input) => {
    expect(normalizePackageVersion(input)).toBeUndefined();
  });

  it('is idempotent on its own output', () => {
    const canonical = normalizePackageVersion('2.1');
    expect(canonical).toBeDefined();
    expect(normalizePackageVersion(canonical!)).toBe(canonical);
  });
});

describe('download names', () => {
  it('names the bundle <name>-<version>.zip', () => {
    expect(generateBundleDownloadName('nw-ext', '1.2.0')).toBe('nw-ext-1.2.0.zip');
  });

  it('names the lockfile lockfile.json', () => {
    expect(LOCKFILE_DOWNLOAD_NAME).toBe('lockfile.json');
  });
});

describe('describeNameOwnership', () => {
  it('is available when no package row exists', () => {
    expect(describeNameOwnership(null, 'me')).toBe('available');
  });

  it('is owned when the viewer is the author', () => {
    expect(describeNameOwnership('me', 'me')).toBe('owned');
  });

  it("is taken when it is another author's name", () => {
    expect(describeNameOwnership('someone-else', 'me')).toBe('taken');
  });
});

describe('contributors column', () => {
  it('splits a joined list back into the trimmed, non-empty names in order', () => {
    const names = ['  Ada Lovelace ', '', 'Alan Turing', '   ', 'Grace Hopper'];

    expect(splitContributors(joinContributors(names))).toEqual([
      'Ada Lovelace',
      'Alan Turing',
      'Grace Hopper',
    ]);
  });

  it('reads the empty column as an empty list', () => {
    expect(splitContributors('')).toEqual([]);
  });

  it('joins an empty list to the empty column', () => {
    expect(joinContributors([])).toBe('');
  });
});
