import { describe, it, expect, beforeEach } from 'vitest';
import type { PackageVersion } from '#prisma/index';
import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import {
  PackageNameTakenError,
  PackageNotFoundError,
  PackageVersionNotPublishedError,
  PackageVersionTakenError,
} from '#src/modules/package/domain/package.errors.ts';
import type { PublishInput } from '#src/modules/package/domain/package.types.ts';
import makePackageService from '#src/modules/package/package.service.ts';
import { ArgumentInvalidException } from '#src/shared/exceptions/index.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { captureTransactionManager } from '#src/shared/test/capture-transaction-manager.ts';

const bundleHash = 'a'.repeat(64);
const lockfileHash = 'b'.repeat(64);

function makeVersionRow(overrides: Partial<PackageVersion> = {}): PackageVersion {
  return {
    id: 'version-1',
    packageId: 'package-1',
    version: '1.0.0',
    status: 'published',
    displayName: 'My Extension',
    shortDescription: 'Short',
    longDescription: 'Long',
    homepage: null,
    license: 'MIT',
    contributors: 'Ada, Grace',
    submissionId: 'submission-1',
    bundleHash,
    lockfileHash,
    publishedAt: new Date('2026-12-01T00:00:00Z'),
    createdAt: new Date('2026-11-30T00:00:00Z'),
    ...overrides,
  };
}

const publishInput: PublishInput = {
  submissionId: 'submission-1',
  authorId: 'user-1',
  name: 'my-extension',
  version: '1.0.0',
  displayName: 'My Extension',
  shortDescription: 'Short',
  longDescription: 'Long',
  contributors: 'Ada, Grace',
  homepage: null,
  license: 'MIT',
  bundleHash,
  lockfileHash,
};

function setup() {
  const packageRepository = mockPort<Dependencies['packageRepository']>();
  const jobQueue = mockPort<Dependencies['jobQueue']>();
  const fileService = mockPort<Dependencies['fileService']>();
  const listPackagesQuery = mockPort<Dependencies['listPackagesQuery']>();
  fileService.getPublicUrl.mockImplementation((key: string) => `https://public.test/${key}`);
  const { transactionManager, contexts } = captureTransactionManager();
  const service = makePackageService({
    transactionManager,
    jobQueue,
    fileService,
    packageRepository,
    listPackagesQuery,
  } as never);
  return { service, contexts, packageRepository, jobQueue, fileService, listPackagesQuery };
}

let deps: ReturnType<typeof setup>;

beforeEach(() => {
  deps = setup();
});

describe('packageService.checkPublishable', () => {
  it('reports a version taken when any row of name@version exists, whatever its status', async () => {
    deps.packageRepository.findPublishingHistory.mockResolvedValue({
      nameOwnerId: 'user-1',
      nameHasPublished: false,
      authorHasPublished: false,
      versionTaken: true,
    });

    await expect(deps.service.checkPublishable('user-1', 'my-extension', '1.0.0')).resolves.toEqual(
      {
        name: 'owned',
        version: 'taken',
      },
    );
  });

  it('reports a version free when no row exists', async () => {
    deps.packageRepository.findPublishingHistory.mockResolvedValue({
      nameOwnerId: null,
      nameHasPublished: false,
      authorHasPublished: false,
      versionTaken: false,
    });

    await expect(deps.service.checkPublishable('user-1', 'my-extension', '1.0.0')).resolves.toEqual(
      {
        name: 'available',
        version: 'free',
      },
    );
  });

  it('asks the repository about the canonical form of a two part version', async () => {
    deps.packageRepository.findPublishingHistory.mockResolvedValue({
      nameOwnerId: null,
      nameHasPublished: false,
      authorHasPublished: false,
      versionTaken: true,
    });

    await deps.service.checkPublishable('user-1', 'my-extension', '1.0');

    expect(deps.packageRepository.findPublishingHistory).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ version: '1.0.0' }),
    );
  });

  it('refuses a version that is not canonical semver without a lookup', async () => {
    await expect(
      deps.service.checkPublishable('user-1', 'my-extension', '1.0.0-beta'),
    ).rejects.toBeInstanceOf(ArgumentInvalidException);
    expect(deps.packageRepository.findPublishingHistory).not.toHaveBeenCalled();
  });

  it('answers only the name when no version is asked for', async () => {
    deps.packageRepository.findPublishingHistory.mockResolvedValue({
      nameOwnerId: 'user-2',
      nameHasPublished: true,
      authorHasPublished: false,
      versionTaken: false,
    });

    await expect(deps.service.checkPublishable('user-1', 'my-extension')).resolves.toEqual({
      name: 'taken',
    });
  });
});

describe('packageService.resolve', () => {
  const latest = { version: '2.0.0', bundleHash: 'c'.repeat(64), lockfileHash: 'd'.repeat(64) };
  const older = { version: '1.0.0', bundleHash, lockfileHash };

  function resolvedFor(objects: typeof latest) {
    return {
      version: objects.version,
      bundleUrl: `https://public.test/${generateObjectKey(objects.bundleHash)}`,
      lockfileUrl: `https://public.test/${generateObjectKey(objects.lockfileHash)}`,
    };
  }

  beforeEach(() => {
    deps.packageRepository.findPublishedObjectsByName.mockResolvedValue(
      new Map([
        ['gis-tools', [latest, older]],
        ['withdrawn', []],
      ]),
    );
  });

  it('resolves a spec without a version to the latest published version', async () => {
    await expect(deps.service.resolve([{ name: 'gis-tools' }])).resolves.toEqual([
      { name: 'gis-tools', version: null, status: 'published', resolved: resolvedFor(latest) },
    ]);
  });

  it('resolves a pinned version that is published', async () => {
    await expect(deps.service.resolve([{ name: 'gis-tools', version: '1.0.0' }])).resolves.toEqual([
      { name: 'gis-tools', version: '1.0.0', status: 'published', resolved: resolvedFor(older) },
    ]);
  });

  it('resolves a two part pin to the stored three part version', async () => {
    await expect(deps.service.resolve([{ name: 'gis-tools', version: '1.0' }])).resolves.toEqual([
      { name: 'gis-tools', version: '1.0', status: 'published', resolved: resolvedFor(older) },
    ]);
  });

  it('reports unpublished for a pin that is not canonical semver', async () => {
    await expect(
      deps.service.resolve([{ name: 'gis-tools', version: '1.0.0-beta' }]),
    ).resolves.toEqual([{ name: 'gis-tools', version: '1.0.0-beta', status: 'unpublished' }]);
  });

  it('reports unpublished for a known name whose pinned version is not published', async () => {
    await expect(deps.service.resolve([{ name: 'gis-tools', version: '3.0.0' }])).resolves.toEqual([
      { name: 'gis-tools', version: '3.0.0', status: 'unpublished' },
    ]);
  });

  it('reports unpublished for a known name with nothing published', async () => {
    await expect(deps.service.resolve([{ name: 'withdrawn' }])).resolves.toEqual([
      { name: 'withdrawn', version: null, status: 'unpublished' },
    ]);
  });

  it('reports unknown for a name that never existed', async () => {
    await expect(deps.service.resolve([{ name: 'nothing', version: '1.0.0' }])).resolves.toEqual([
      { name: 'nothing', version: '1.0.0', status: 'unknown' },
    ]);
  });

  it('answers in request order and reads each name once', async () => {
    const specs = [
      { name: 'nothing' },
      { name: 'gis-tools', version: '1.0.0' },
      { name: 'withdrawn' },
      { name: 'gis-tools' },
    ];

    const results = await deps.service.resolve(specs);

    expect(results.map(({ name, version }) => [name, version])).toEqual([
      ['nothing', null],
      ['gis-tools', '1.0.0'],
      ['withdrawn', null],
      ['gis-tools', null],
    ]);
    expect(deps.packageRepository.findPublishedObjectsByName).toHaveBeenCalledTimes(1);
    expect(deps.packageRepository.findPublishedObjectsByName.mock.calls[0]![1]).toEqual([
      'nothing',
      'gis-tools',
      'withdrawn',
    ]);
  });
});

describe('packageService.publish', () => {
  it('inserts the version as pending and enqueues its job in the same transaction', async () => {
    deps.packageRepository.ensurePackage.mockResolvedValue({ id: 'package-1' });
    deps.packageRepository.insertVersion.mockResolvedValue('version-1');
    const ctx = Object.create(null) as TransactionContext;

    await deps.service.publish(ctx, publishInput);

    const { name: _name, authorId: _authorId, ...version } = publishInput;
    expect(deps.packageRepository.ensurePackage).toHaveBeenCalledWith(
      ctx,
      'my-extension',
      'user-1',
    );
    expect(deps.packageRepository.insertVersion).toHaveBeenCalledWith(ctx, 'package-1', version);
    for (const call of [
      deps.packageRepository.ensurePackage.mock.calls[0],
      deps.packageRepository.insertVersion.mock.calls[0],
      deps.jobQueue.sendTx.mock.calls[0],
    ]) {
      expect(call?.[0]).toBe(ctx);
    }
    expect(deps.contexts).toEqual([]);
    expect(deps.jobQueue.sendTx).toHaveBeenCalledWith(
      ctx,
      workersConfig.publishVersion.queueName,
      { versionId: 'version-1' },
      { singletonKey: 'version-1' },
    );
    expect(deps.fileService.copyToPublic).not.toHaveBeenCalled();
  });

  it('refuses a name@version that already has a row and enqueues no job', async () => {
    deps.packageRepository.ensurePackage.mockResolvedValue({ id: 'package-1' });
    deps.packageRepository.insertVersion.mockResolvedValue(null);

    await expect(deps.service.publish({} as never, publishInput)).rejects.toBeInstanceOf(
      PackageVersionTakenError,
    );
    expect(deps.jobQueue.sendTx).not.toHaveBeenCalled();
  });

  it('inserts nothing and enqueues no job for a name owned by another author', async () => {
    deps.packageRepository.ensurePackage.mockRejectedValue(
      new PackageNameTakenError('my-extension'),
    );

    await expect(deps.service.publish({} as never, publishInput)).rejects.toBeInstanceOf(
      PackageNameTakenError,
    );
    expect(deps.packageRepository.insertVersion).not.toHaveBeenCalled();
    expect(deps.jobQueue.sendTx).not.toHaveBeenCalled();
  });
});

describe('packageService.publishVersion', () => {
  it('copies both objects under their download names, then flips the row', async () => {
    deps.packageRepository.findVersionToPublish.mockResolvedValue({
      ...makeVersionRow({ status: 'pending', publishedAt: null }),
      package: { name: 'my-extension' },
    });

    await deps.service.publishVersion('version-1');

    expect(deps.fileService.copyToPublic).toHaveBeenCalledWith(generateObjectKey(bundleHash), {
      contentType: 'application/zip',
      downloadName: 'my-extension-1.0.0.zip',
    });
    expect(deps.fileService.copyToPublic).toHaveBeenCalledWith(generateObjectKey(lockfileHash), {
      contentType: 'application/json',
      downloadName: 'lockfile.json',
    });
    expect(deps.packageRepository.markPublished).toHaveBeenCalledWith(
      expect.anything(),
      'version-1',
    );
  });

  it('copies again on a second run, so a crash between the copies and the flip repairs itself', async () => {
    deps.packageRepository.findVersionToPublish.mockResolvedValue({
      ...makeVersionRow({ status: 'pending', publishedAt: null }),
      package: { name: 'my-extension' },
    });

    await deps.service.publishVersion('version-1');
    await deps.service.publishVersion('version-1');

    expect(deps.fileService.copyToPublic).toHaveBeenCalledTimes(4);
    expect(deps.packageRepository.markPublished).toHaveBeenCalledTimes(2);
  });

  it('does not flip the row when a copy fails', async () => {
    deps.packageRepository.findVersionToPublish.mockResolvedValue({
      ...makeVersionRow({ status: 'pending', publishedAt: null }),
      package: { name: 'my-extension' },
    });
    deps.fileService.copyToPublic.mockRejectedValue(new Error('storage down'));

    await expect(deps.service.publishVersion('version-1')).rejects.toThrow('storage down');
    expect(deps.packageRepository.markPublished).not.toHaveBeenCalled();
  });

  it('copies nothing for a version a moderator unpublished', async () => {
    deps.packageRepository.findVersionToPublish.mockResolvedValue(null);

    await deps.service.publishVersion('version-1');

    expect(deps.fileService.copyToPublic).not.toHaveBeenCalled();
    expect(deps.packageRepository.markPublished).not.toHaveBeenCalled();
  });
});

describe('packageService.unpublish', () => {
  it('deletes the public objects no other published version shares', async () => {
    deps.packageRepository.findVersionId.mockResolvedValue('version-1');
    deps.packageRepository.unpublish.mockResolvedValue({ bundleHash, lockfileHash });
    deps.packageRepository.isHashPublishedOrPending.mockImplementation(
      async (_ctx: unknown, hash: string) => hash === lockfileHash,
    );

    await deps.service.unpublish('my-extension', '1.0.0');

    expect(deps.packageRepository.unpublish).toHaveBeenCalledWith(expect.anything(), 'version-1');
    expect(deps.fileService.deletePublic).toHaveBeenCalledTimes(1);
    expect(deps.fileService.deletePublic).toHaveBeenCalledWith(generateObjectKey(bundleHash));
  });

  it('resolves, unpublishes and checks shared hashes in one transaction', async () => {
    deps.packageRepository.findVersionId.mockResolvedValue('version-1');
    deps.packageRepository.unpublish.mockResolvedValue({ bundleHash, lockfileHash });
    deps.packageRepository.isHashPublishedOrPending.mockResolvedValue(false);

    await deps.service.unpublish('my-extension', '1.0.0');

    expect(deps.contexts).toHaveLength(1);
    const [ctx] = deps.contexts;
    expect(deps.packageRepository.isHashPublishedOrPending).toHaveBeenCalledTimes(2);
    for (const call of [
      deps.packageRepository.findVersionId.mock.calls[0],
      deps.packageRepository.unpublish.mock.calls[0],
      ...deps.packageRepository.isHashPublishedOrPending.mock.calls,
    ]) {
      expect(call?.[0]).toBe(ctx);
    }
  });

  it('refuses a pending version and deletes nothing', async () => {
    deps.packageRepository.findVersionId.mockResolvedValue('version-1');
    deps.packageRepository.unpublish.mockResolvedValue(null);

    const result = deps.service.unpublish('my-extension', '1.0.0');

    await expect(result).rejects.toBeInstanceOf(PackageVersionNotPublishedError);
    await expect(result).rejects.toMatchObject({
      message: 'Package my-extension version 1.0.0 is not published',
      metadata: { name: 'my-extension', version: '1.0.0' },
    });
    expect(deps.fileService.deletePublic).not.toHaveBeenCalled();
  });

  it('unpublishes a two part version by its canonical form', async () => {
    deps.packageRepository.findVersionId.mockResolvedValue('version-1');
    deps.packageRepository.unpublish.mockResolvedValue({ bundleHash, lockfileHash });

    await deps.service.unpublish('my-extension', '1.0');

    expect(deps.packageRepository.findVersionId).toHaveBeenCalledWith(
      expect.anything(),
      'my-extension',
      '1.0.0',
    );
  });

  it('reports a version that is not canonical semver as not found without a lookup', async () => {
    await expect(deps.service.unpublish('my-extension', '01.0')).rejects.toBeInstanceOf(
      PackageNotFoundError,
    );
    expect(deps.packageRepository.findVersionId).not.toHaveBeenCalled();
  });

  it('reports a missing name@version as not found', async () => {
    deps.packageRepository.findVersionId.mockResolvedValue(null);

    await expect(deps.service.unpublish('my-extension', '9.9.9')).rejects.toBeInstanceOf(
      PackageNotFoundError,
    );
    expect(deps.packageRepository.unpublish).not.toHaveBeenCalled();
    expect(deps.fileService.deletePublic).not.toHaveBeenCalled();
  });
});

describe('packageService.findByName', () => {
  it('builds the detail from the newest published version with public URLs', async () => {
    const latest = makeVersionRow({
      id: 'version-2',
      version: '1.1.0',
      publishedAt: new Date('2026-12-02T00:00:00Z'),
    });
    const older = makeVersionRow();
    deps.packageRepository.findPublishedPackage.mockResolvedValue({
      name: 'my-extension',
      author: { id: 'user-1', name: 'Ada' },
      versions: [latest, older],
    });

    const detail = await deps.service.findByName('my-extension');

    expect(detail).toEqual({
      name: 'my-extension',
      author: { id: 'user-1', name: 'Ada' },
      latest: {
        name: 'my-extension',
        version: '1.1.0',
        displayName: 'My Extension',
        shortDescription: 'Short',
        longDescription: 'Long',
        homepage: null,
        license: 'MIT',
        contributors: ['Ada', 'Grace'],
        publishedAt: latest.publishedAt,
        bundleUrl: `https://public.test/${generateObjectKey(bundleHash)}`,
        lockfileUrl: `https://public.test/${generateObjectKey(lockfileHash)}`,
      },
      versions: [
        { version: '1.1.0', publishedAt: latest.publishedAt },
        { version: '1.0.0', publishedAt: older.publishedAt },
      ],
    });
  });

  it('reports a name with no published version as not found', async () => {
    deps.packageRepository.findPublishedPackage.mockResolvedValue(null);

    await expect(deps.service.findByName('my-extension')).rejects.toBeInstanceOf(
      PackageNotFoundError,
    );
  });
});

describe('packageService.findVersion', () => {
  it('returns the published version with its own fields', async () => {
    deps.packageRepository.findPublishedVersion.mockResolvedValue(
      makeVersionRow({ homepage: 'https://example.org' }),
    );

    const detail = await deps.service.findVersion('my-extension', '1.0.0');

    expect(deps.packageRepository.findPublishedVersion).toHaveBeenCalledWith(
      expect.anything(),
      'my-extension',
      '1.0.0',
    );
    expect(detail.homepage).toBe('https://example.org');
    expect(detail.version).toBe('1.0.0');
  });

  it('looks a two part version up by its canonical form', async () => {
    deps.packageRepository.findPublishedVersion.mockResolvedValue(makeVersionRow());

    await deps.service.findVersion('my-extension', '1.0');

    expect(deps.packageRepository.findPublishedVersion).toHaveBeenCalledWith(
      expect.anything(),
      'my-extension',
      '1.0.0',
    );
  });

  it('reports a version that is not canonical semver as not found without a lookup', async () => {
    await expect(deps.service.findVersion('my-extension', '1.0.0-beta')).rejects.toBeInstanceOf(
      PackageNotFoundError,
    );
    expect(deps.packageRepository.findPublishedVersion).not.toHaveBeenCalled();
  });

  it('reports a pending, unpublished or missing version as not found', async () => {
    deps.packageRepository.findPublishedVersion.mockResolvedValue(null);

    await expect(deps.service.findVersion('my-extension', '1.0.0')).rejects.toBeInstanceOf(
      PackageNotFoundError,
    );
  });
});

describe('packageService.list', () => {
  it('returns the list query page', async () => {
    const page = { count: 0, limit: 20, page: 0, data: [] };
    deps.listPackagesQuery.execute.mockResolvedValue(page);

    await expect(deps.service.list({ keyword: 'nw' })).resolves.toBe(page);
    expect(deps.listPackagesQuery.execute).toHaveBeenCalledWith({ keyword: 'nw' });
  });
});
