import { describe, it, expect } from 'vitest';

import {
  PACKAGE_NAME_PATTERN,
  PACKAGE_VERSION_PATTERN,
  LOCKFILE_DOWNLOAD_NAME,
  describeNameOwnership,
  generateBundleDownloadName,
  joinContributors,
  splitContributors,
} from '#src/modules/package/domain/package.domain.ts';

const namePattern = new RegExp(PACKAGE_NAME_PATTERN);
const versionPattern = new RegExp(PACKAGE_VERSION_PATTERN);
const libraryManagerPattern = /^(\d+)\.(\d+)(?:\.(\d+))?(.*)?$/;

describe('PACKAGE_NAME_PATTERN', () => {
  it.each(['nw-ext', 'nw2', 'a', 'gis-2-tools'])('takes %s', (name) => {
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
    'nw_ext',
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

describe('PACKAGE_VERSION_PATTERN', () => {
  it.each(['1.0', '1.0.0', '10.20.30'])('takes %s, which LibraryManager parses', (version) => {
    expect(libraryManagerPattern.test(version)).toBe(true);
    expect(versionPattern.test(version)).toBe(true);
  });

  it.each(['1.0.0-beta', '1.0-rc.1', '1.0.0+build.5', '1.0.0.1', '2.1beta'])(
    'refuses %s, a suffix LibraryManager would parse',
    (version) => {
      expect(libraryManagerPattern.test(version)).toBe(true);
      expect(versionPattern.test(version)).toBe(false);
    },
  );

  it.each(['1', 'v1.0', '1.x', '.1.0', 'a.b', '', '1.'])(
    'refuses %j, which LibraryManager throws on',
    (version) => {
      expect(libraryManagerPattern.test(version)).toBe(false);
      expect(versionPattern.test(version)).toBe(false);
    },
  );

  it.each(['1.0 beta', '1.0/2', '1.0.0/../x', ' 1.0', '1.0\n'])(
    'refuses %j with a space or slash',
    (version) => {
      expect(versionPattern.test(version)).toBe(false);
    },
  );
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
