import { describe, expect, it } from 'vitest';
import packageMapper from '#src/modules/package/package.mapper.ts';
import type {
  PackageDetail,
  PackageVersionDetail,
} from '#src/modules/package/domain/package.types.ts';

const mapper = packageMapper();

const bundleUrl = 'https://packages.example.org/objects/sha256/aaa';
const lockfileUrl = 'https://packages.example.org/objects/sha256/bbb';

function makeVersion(overrides: Partial<PackageVersionDetail> = {}): PackageVersionDetail {
  return {
    name: 'gis-tools',
    version: '1.0.0',
    displayName: 'GIS Tools',
    shortDescription: 'Short',
    longDescription: 'Long',
    homepage: null,
    license: 'MIT',
    contributors: ['Ada', 'Grace'],
    publishedAt: new Date('2026-12-01T10:00:00.000Z'),
    bundleUrl,
    lockfileUrl,
    ...overrides,
  };
}

describe('packageMapper', () => {
  describe('toVersionResponse', () => {
    it('keeps the bundle and lockfile URLs exactly as the service built them', () => {
      const response = mapper.toVersionResponse(makeVersion());
      expect(response.bundleUrl).toBe(bundleUrl);
      expect(response.lockfileUrl).toBe(lockfileUrl);
    });

    it.each(['1.0.0', '10.20.30'])(
      'passes the version string %s through untouched',
      (version) => {
        expect(mapper.toVersionResponse(makeVersion({ version })).version).toBe(version);
      },
    );

    it('serialises publishedAt as an ISO string', () => {
      expect(mapper.toVersionResponse(makeVersion()).publishedAt).toBe('2026-12-01T10:00:00.000Z');
    });
  });

  describe('toDetailResponse', () => {
    it('maps the latest version and every listed version with their strings untouched', () => {
      const detail: PackageDetail = {
        name: 'gis-tools',
        author: { id: 'user-1', name: null },
        latest: makeVersion({ version: '1.1.0' }),
        versions: [
          { version: '1.1.0', publishedAt: new Date('2026-12-02T00:00:00.000Z') },
          { version: '1.0.0', publishedAt: new Date('2026-12-01T00:00:00.000Z') },
        ],
      };

      const response = mapper.toDetailResponse(detail);

      expect(response.latest.version).toBe('1.1.0');
      expect(response.latest.bundleUrl).toBe(bundleUrl);
      expect(response.versions).toEqual([
        { version: '1.1.0', publishedAt: '2026-12-02T00:00:00.000Z' },
        { version: '1.0.0', publishedAt: '2026-12-01T00:00:00.000Z' },
      ]);
    });
  });

  describe('toListItemResponse', () => {
    it('keeps the version strings in order and serialises publishedAt', () => {
      const response = mapper.toListItemResponse({
        name: 'gis-tools',
        displayName: 'GIS Tools',
        shortDescription: 'Short',
        author: { id: 'user-1', name: 'Ada' },
        downloads30d: 42,
        versions: ['1.1.0', '1.0.0'],
        publishedAt: new Date('2026-12-02T00:00:00.000Z'),
      });
      expect(response.versions).toEqual(['1.1.0', '1.0.0']);
      expect(response.publishedAt).toBe('2026-12-02T00:00:00.000Z');
    });
  });
});
