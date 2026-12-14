import { describe, it, expect, vi, beforeEach } from 'vitest';
import makePackageRepository from '#src/modules/package/database/package.repository.ts';
import { PackageNameTakenError } from '#src/modules/package/domain/package.errors.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';

const pkg = {
  findMany: vi.fn(),
  findUnique: vi.fn(),
  findUniqueOrThrow: vi.fn(),
  createMany: vi.fn(),
};
const packageVersion = {
  count: vi.fn(),
  createMany: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
  findUniqueOrThrow: vi.fn(),
  updateMany: vi.fn(),
};

vi.mock('#src/shared/db/prisma-transaction.manager.ts', async (importOriginal) => {
  const actual = await importOriginal<object>();
  return { ...actual, resolveTransaction: () => ({ package: pkg, packageVersion }) };
});

const ctx = {} as TransactionContext;
const repository = makePackageRepository();

beforeEach(() => {
  vi.resetAllMocks();
});

describe('packageRepository.findPublishingHistory', () => {
  it('reports no owner and no history for a name without a Package row', async () => {
    pkg.findUnique.mockResolvedValue(null);
    packageVersion.count.mockResolvedValue(0);

    await expect(
      repository.findPublishingHistory(ctx, {
        name: 'my-extension',
        authorId: 'user-1',
        version: '1.0.0',
      }),
    ).resolves.toEqual({
      nameOwnerId: null,
      nameHasPublished: false,
      authorHasPublished: false,
      versionTaken: false,
    });
  });

  it('counts only published versions as publishing history', async () => {
    pkg.findUnique.mockResolvedValue({ authorId: 'user-1' });
    packageVersion.count.mockResolvedValue(1);

    await repository.findPublishingHistory(ctx, { name: 'my-extension', authorId: 'user-1' });

    expect(packageVersion.count).toHaveBeenCalledWith({
      where: { status: 'published', package: { name: 'my-extension' } },
    });
    expect(packageVersion.count).toHaveBeenCalledWith({
      where: { status: 'published', package: { authorId: 'user-1' } },
    });
  });

  it('takes a version on any row of name@version, whatever its status', async () => {
    pkg.findUnique.mockResolvedValue({ authorId: 'user-1' });
    packageVersion.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    const history = await repository.findPublishingHistory(ctx, {
      name: 'my-extension',
      authorId: 'user-1',
      version: '1.0.0',
    });

    expect(packageVersion.count).toHaveBeenLastCalledWith({
      where: { version: '1.0.0', package: { name: 'my-extension' } },
    });
    expect(history).toMatchObject({
      nameOwnerId: 'user-1',
      nameHasPublished: false,
      versionTaken: true,
    });
  });

  it('never takes a version when none is asked for', async () => {
    pkg.findUnique.mockResolvedValue({ authorId: 'user-1' });
    packageVersion.count.mockResolvedValue(5);

    const history = await repository.findPublishingHistory(ctx, {
      name: 'my-extension',
      authorId: 'user-1',
    });

    expect(history.versionTaken).toBe(false);
    expect(packageVersion.count).toHaveBeenCalledTimes(2);
  });
});

describe('packageRepository.ensurePackage', () => {
  it('inserts without failing on an existing name and returns the row of the same author', async () => {
    pkg.findUniqueOrThrow.mockResolvedValue({ id: 'pkg-1', authorId: 'user-1' });

    await expect(repository.ensurePackage(ctx, 'my-extension', 'user-1')).resolves.toEqual({
      id: 'pkg-1',
    });
    expect(pkg.createMany).toHaveBeenCalledWith({
      data: [{ name: 'my-extension', authorId: 'user-1' }],
      skipDuplicates: true,
    });
  });

  it('throws PackageNameTakenError when another author owns the name', async () => {
    pkg.findUniqueOrThrow.mockResolvedValue({ id: 'pkg-1', authorId: 'user-2' });

    await expect(repository.ensurePackage(ctx, 'my-extension', 'user-1')).rejects.toBeInstanceOf(
      PackageNameTakenError,
    );
  });
});

describe('packageRepository.insertVersion', () => {
  const input = {
    submissionId: 'sub-1',
    version: '1.0.0',
    displayName: 'My Extension',
    shortDescription: 'Short',
    longDescription: 'Long',
    contributors: 'Ada',
    homepage: null,
    license: 'MIT',
    bundleHash: 'a'.repeat(64),
    lockfileHash: 'b'.repeat(64),
  };

  it('returns the id it inserted', async () => {
    packageVersion.createMany.mockResolvedValue({ count: 1 });

    const id = await repository.insertVersion(ctx, 'pkg-1', input);

    const [args] = packageVersion.createMany.mock.calls[0]!;
    expect(args).toEqual({ data: [{ ...input, id, packageId: 'pkg-1' }], skipDuplicates: true });
    expect(id).toEqual(expect.any(String));
  });

  it('returns null when the version already exists', async () => {
    packageVersion.createMany.mockResolvedValue({ count: 0 });

    await expect(repository.insertVersion(ctx, 'pkg-1', input)).resolves.toBeNull();
  });
});

describe('packageRepository.findVersionToPublish', () => {
  it.each(['pending', 'published'])('returns a %s version', async (status) => {
    packageVersion.findUniqueOrThrow.mockResolvedValue({ id: 'ver-1', status });

    await expect(repository.findVersionToPublish(ctx, 'ver-1')).resolves.toEqual({
      id: 'ver-1',
      status,
    });
  });

  it('returns null for an unpublished version, so it never comes back by itself', async () => {
    packageVersion.findUniqueOrThrow.mockResolvedValue({ id: 'ver-1', status: 'unpublished' });

    await expect(repository.findVersionToPublish(ctx, 'ver-1')).resolves.toBeNull();
  });
});

describe('packageRepository.markPublished', () => {
  it('flips a pending version only', async () => {
    await repository.markPublished(ctx, 'ver-1');

    expect(packageVersion.updateMany).toHaveBeenCalledWith({
      where: { id: 'ver-1', status: 'pending' },
      data: { status: 'published', publishedAt: expect.any(Date) },
    });
  });
});

describe('packageRepository.unpublish', () => {
  it('returns the hashes of a published version it flipped', async () => {
    packageVersion.updateMany.mockResolvedValue({ count: 1 });
    packageVersion.findUniqueOrThrow.mockResolvedValue({ bundleHash: 'a', lockfileHash: 'b' });

    await expect(repository.unpublish(ctx, 'ver-1')).resolves.toEqual({
      bundleHash: 'a',
      lockfileHash: 'b',
    });
    expect(packageVersion.updateMany).toHaveBeenCalledWith({
      where: { id: 'ver-1', status: 'published' },
      data: { status: 'unpublished' },
    });
  });

  it('returns null when the version was not published', async () => {
    packageVersion.updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.unpublish(ctx, 'ver-1')).resolves.toBeNull();
    expect(packageVersion.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});

describe('packageRepository.isHashPublishedOrPending', () => {
  it('matches the hash as a bundle or a lockfile of a pending or published version', async () => {
    packageVersion.count.mockResolvedValue(1);

    await expect(repository.isHashPublishedOrPending(ctx, 'a')).resolves.toBe(true);
    expect(packageVersion.count).toHaveBeenCalledWith({
      where: {
        status: { in: ['pending', 'published'] },
        OR: [{ bundleHash: 'a' }, { lockfileHash: 'a' }],
      },
    });
  });

  it('reports a hash no pending or published version uses as free', async () => {
    packageVersion.count.mockResolvedValue(0);

    await expect(repository.isHashPublishedOrPending(ctx, 'a')).resolves.toBe(false);
  });
});

describe('packageRepository.findVersionId', () => {
  it('finds name@version whatever its status', async () => {
    packageVersion.findFirst.mockResolvedValue({ id: 'ver-1' });

    await expect(repository.findVersionId(ctx, 'my-extension', '1.0.0')).resolves.toBe('ver-1');
    expect(packageVersion.findFirst.mock.calls[0]![0].where).toEqual({
      version: '1.0.0',
      package: { name: 'my-extension' },
    });
  });

  it('returns null for a missing version', async () => {
    packageVersion.findFirst.mockResolvedValue(null);

    await expect(repository.findVersionId(ctx, 'my-extension', '1.0.0')).resolves.toBeNull();
  });
});

describe('packageRepository.findPublishedPackage', () => {
  const author = { id: 'user-1', name: 'Ada' };

  it('reads published versions newest first', async () => {
    const found = { name: 'my-extension', author, versions: [{ id: 'ver-2' }, { id: 'ver-1' }] };
    pkg.findUnique.mockResolvedValue(found);

    await expect(repository.findPublishedPackage(ctx, 'my-extension')).resolves.toEqual(found);
    expect(pkg.findUnique.mock.calls[0]![0].select.versions).toEqual({
      where: { status: 'published' },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('returns null for a package with no published version', async () => {
    pkg.findUnique.mockResolvedValue({ name: 'my-extension', author, versions: [] });

    await expect(repository.findPublishedPackage(ctx, 'my-extension')).resolves.toBeNull();
  });

  it('returns null for a missing package', async () => {
    pkg.findUnique.mockResolvedValue(null);

    await expect(repository.findPublishedPackage(ctx, 'my-extension')).resolves.toBeNull();
  });
});

describe('packageRepository.findPublishedObjectsByName', () => {
  const objects = { bundleHash: 'a'.repeat(64), lockfileHash: 'b'.repeat(64) };

  it('groups published versions under each known name and keeps names without any', async () => {
    pkg.findMany.mockResolvedValue([
      { id: 'package-1', name: 'gis-tools' },
      { id: 'package-2', name: 'withdrawn' },
    ]);
    packageVersion.findMany.mockResolvedValue([
      { packageId: 'package-1', version: '2.0.0', ...objects },
      { packageId: 'package-1', version: '1.0.0', ...objects },
    ]);

    const published = await repository.findPublishedObjectsByName(ctx, [
      'gis-tools',
      'withdrawn',
      'nothing',
    ]);

    expect([...published.entries()]).toEqual([
      [
        'gis-tools',
        [
          { version: '2.0.0', ...objects },
          { version: '1.0.0', ...objects },
        ],
      ],
      ['withdrawn', []],
    ]);
    expect(packageVersion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'published', packageId: { in: ['package-1', 'package-2'] } },
      }),
    );
  });

  it('skips the version query when no name is known', async () => {
    pkg.findMany.mockResolvedValue([]);

    await expect(repository.findPublishedObjectsByName(ctx, ['nothing'])).resolves.toEqual(
      new Map(),
    );
    expect(packageVersion.findMany).not.toHaveBeenCalled();
  });
});

describe('packageRepository.findPublishedVersion', () => {
  it('reads name@version only when published', async () => {
    packageVersion.findFirst.mockResolvedValue(null);

    await expect(repository.findPublishedVersion(ctx, 'my-extension', '1.0.0')).resolves.toBeNull();
    expect(packageVersion.findFirst).toHaveBeenCalledWith({
      where: { version: '1.0.0', status: 'published', package: { name: 'my-extension' } },
    });
  });
});
