import { describe, it, expect, beforeEach } from 'vitest';
import type { SubmissionStatus } from '#prisma/index';
import workersConfig from '#src/config/workers.ts';
import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';
import {
  PackageNameReservedError,
  PackageNameTakenError,
  PackageVersionTakenError,
} from '#src/modules/package/domain/package.errors.ts';
import type { PublishingHistory } from '#src/modules/package/domain/package.types.ts';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import {
  AuthorBannedError,
  NewcomerOpenLimitError,
  SubmissionConflictError,
  SubmissionNotFoundError,
} from '#src/modules/submission/domain/submission.errors.ts';
import type {
  BundleUpload,
  NewSubmissionInput,
  Viewer,
} from '#src/modules/submission/domain/submission.types.ts';
import makeSubmissionMapper from '#src/modules/submission/submission.mapper.ts';
import makeSubmissionService from '#src/modules/submission/submission.service.ts';
import { mockPort } from '#src/shared/test/mock-port.ts';
import { captureTransactionManager } from '#src/shared/test/capture-transaction-manager.ts';

const bundleHash = 'a'.repeat(64);
const lockfileHash = 'b'.repeat(64);

const input: NewSubmissionInput = {
  name: 'my-extension',
  version: '1.0.0',
  displayName: 'My Extension',
  shortDescription: 'Short',
  longDescription: 'Long',
  contributors: ['Ada', 'Grace'],
  license: 'MIT',
};

const bundle: BundleUpload = {
  filename: 'bundle.zip',
  buffer: Buffer.from('zip'),
  contentType: 'application/zip',
};

const freshHistory: PublishingHistory = {
  nameOwnerId: null,
  nameHasPublished: false,
  authorHasPublished: false,
  versionTaken: false,
};

function makeRecord(overrides: Partial<SubmissionRecord> = {}): SubmissionRecord {
  return {
    id: 'submission-1',
    status: 'in_review',
    authorId: 'user-1',
    author: { id: 'user-1', name: 'Ada', banned: null },
    contributors: 'Ada, Grace',
    name: 'my-extension',
    version: '1.0.0',
    displayName: 'My Extension',
    shortDescription: 'Short',
    longDescription: 'Long',
    homepage: null,
    license: 'MIT',
    bundleHash,
    lockfileHash,
    processingResult: null,
    scanResult: null,
    note: null,
    decidedById: null,
    decidedAt: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    ...overrides,
  };
}

function setup() {
  const jobQueue = mockPort<Dependencies['jobQueue']>();
  const fileService = mockPort<Dependencies['fileService']>();
  const packageService = mockPort<Dependencies['packageService']>();
  const submissionRepository = mockPort<Dependencies['submissionRepository']>();
  const submissionMailService = mockPort<Dependencies['submissionMailService']>();
  fileService.upload.mockResolvedValue({ hash: bundleHash });
  fileService.getUrl.mockImplementation(
    async (key: string, { downloadName }: { downloadName: string }) =>
      `https://private.test/${key}?name=${downloadName}`,
  );
  fileService.getPublicUrl.mockImplementation((key: string) => `https://public.test/${key}`);
  packageService.findPublishingHistory.mockResolvedValue(freshHistory);
  submissionRepository.findPackageContexts.mockResolvedValue(new Map());
  submissionRepository.countOpen.mockResolvedValue(0);
  submissionRepository.findAuthor.mockResolvedValue({ id: 'user-1', name: 'Ada', banned: null });
  submissionRepository.insert.mockImplementation(async (_ctx, data: { id: string }) =>
    makeRecord({ id: data.id, status: 'pending', lockfileHash: null }),
  );
  const { transactionManager, contexts } = captureTransactionManager();
  const service = makeSubmissionService({
    transactionManager,
    jobQueue,
    fileService,
    packageService,
    submissionRepository,
    submissionMailService,
    submissionMapper: makeSubmissionMapper(),
  } as never);
  return {
    service,
    contexts,
    jobQueue,
    fileService,
    packageService,
    submissionRepository,
    submissionMailService,
  };
}

let deps: ReturnType<typeof setup>;

beforeEach(() => {
  deps = setup();
});

describe('submissionService.create', () => {
  it('inserts a pending row, queues its processing job and the received email', async () => {
    const entity = await deps.service.create('user-1', input, bundle);

    expect(deps.fileService.upload).toHaveBeenCalledWith(bundle);
    const [, data] = deps.submissionRepository.insert.mock.calls[0] ?? [];
    expect(data).toMatchObject({
      authorId: 'user-1',
      name: 'my-extension',
      contributors: 'Ada, Grace',
      bundleHash,
    });
    expect(deps.jobQueue.sendTx).toHaveBeenCalledWith(
      expect.anything(),
      workersConfig.processSubmission.queueName,
      { submissionId: entity.id },
      { singletonKey: entity.id },
    );
    expect(deps.submissionMailService.received).toHaveBeenCalledOnce();
    expect(entity.status).toBe('pending');
    expect(entity.contributors).toEqual(['Ada', 'Grace']);
  });

  it('runs every policy read, the insert, the enqueue and the email in one transaction', async () => {
    await deps.service.create('user-1', input, bundle);

    expect(deps.contexts).toHaveLength(1);
    const [ctx] = deps.contexts;
    expect(deps.submissionRepository.countOpen).toHaveBeenCalledTimes(2);
    const ctxArguments = [
      deps.packageService.findPublishingHistory.mock.calls[0]?.[0],
      deps.submissionRepository.findAuthor.mock.calls[0]?.[0],
      ...deps.submissionRepository.countOpen.mock.calls.map((call) => call[0]),
      deps.submissionRepository.insert.mock.calls[0]?.[0],
      deps.jobQueue.sendTx.mock.calls[0]?.[0],
      deps.submissionMailService.received.mock.calls[0]?.[1],
    ];
    for (const received of ctxArguments) expect(received).toBe(ctx);
  });

  it('fails a second open submission by a newcomer with NewcomerOpenLimitError and no row', async () => {
    deps.submissionRepository.countOpen.mockImplementation(async (_ctx, by: object) =>
      'authorId' in by ? 1 : 0,
    );

    await expect(deps.service.create('user-1', input, bundle)).rejects.toBeInstanceOf(
      NewcomerOpenLimitError,
    );
    expect(deps.submissionRepository.insert).not.toHaveBeenCalled();
    expect(deps.jobQueue.sendTx).not.toHaveBeenCalled();
  });

  it("fails a submission for another author's name with PackageNameTakenError and no row", async () => {
    deps.packageService.findPublishingHistory.mockResolvedValue({
      ...freshHistory,
      nameOwnerId: 'user-2',
    });

    await expect(deps.service.create('user-1', input, bundle)).rejects.toBeInstanceOf(
      PackageNameTakenError,
    );
    expect(deps.submissionRepository.insert).not.toHaveBeenCalled();
  });

  it('fails a submission for a taken name@version with PackageVersionTakenError and no row', async () => {
    deps.packageService.findPublishingHistory.mockResolvedValue({
      ...freshHistory,
      nameOwnerId: 'user-1',
      versionTaken: true,
    });

    await expect(deps.service.create('user-1', input, bundle)).rejects.toBeInstanceOf(
      PackageVersionTakenError,
    );
    expect(deps.submissionRepository.insert).not.toHaveBeenCalled();
  });

  it('fails a submission by a banned author with AuthorBannedError and no row or job', async () => {
    deps.submissionRepository.findAuthor.mockResolvedValue({
      id: 'user-1',
      name: 'Ada',
      banned: true,
    });

    await expect(deps.service.create('user-1', input, bundle)).rejects.toBeInstanceOf(
      AuthorBannedError,
    );
    expect(deps.submissionRepository.findAuthor).toHaveBeenCalledWith(expect.anything(), 'user-1');
    expect(deps.submissionRepository.insert).not.toHaveBeenCalled();
    expect(deps.jobQueue.sendTx).not.toHaveBeenCalled();
  });

  it.each([
    'availability',
    'false',
    'netlogo',
    'nlpm',
    'no',
    'null',
    'off',
    'on',
    'search',
    'true',
    'yes',
  ])('refuses the reserved name %s before insertion', async (name) => {
    await expect(
      deps.service.create('user-1', { ...input, name }, bundle),
    ).rejects.toBeInstanceOf(PackageNameReservedError);
    expect(deps.submissionRepository.insert).not.toHaveBeenCalled();
  });
});

describe('submissionService.list', () => {
  it('passes the viewer scope and filters to the repository and maps every row', async () => {
    const viewer: Viewer = { id: 'user-1', systemRole: 'user' };
    const params = {
      limit: 10,
      page: 0,
      offset: 0,
      orderBy: { field: 'createdAt', param: 'desc' as const },
    };
    deps.submissionRepository.list.mockResolvedValue({
      count: 1,
      limit: 10,
      page: 0,
      data: [makeRecord()],
    });

    const page = await deps.service.list(viewer, { status: 'in_review' }, params as never);

    expect(deps.submissionRepository.list).toHaveBeenCalledWith(
      expect.anything(),
      viewer,
      { status: 'in_review' },
      params,
    );
    expect(page.count).toBe(1);
    expect(page.data[0]?.author).toEqual({ id: 'user-1', name: 'Ada' });
  });
});

describe('submissionService.list package context', () => {
  const viewer: Viewer = { id: 'mod-1', systemRole: 'moderator' };
  const params = {
    limit: 10,
    page: 0,
    offset: 0,
    orderBy: { field: 'createdAt', param: 'asc' as const },
  };

  it('reads the package context once per page for the distinct names', async () => {
    deps.submissionRepository.list.mockResolvedValue({
      count: 3,
      limit: 10,
      page: 0,
      data: [
        makeRecord({ id: 's-1', name: 'csv-tools' }),
        makeRecord({ id: 's-2', name: 'csv-tools' }),
        makeRecord({ id: 's-3', name: 'text-tools' }),
      ],
    });

    await deps.service.list(viewer, { status: 'in_review' }, params as never);

    expect(deps.submissionRepository.findPackageContexts).toHaveBeenCalledOnce();
    expect(deps.submissionRepository.findPackageContexts).toHaveBeenCalledWith(expect.anything(), [
      'csv-tools',
      'text-tools',
    ]);
  });

  it('gives an update its latest published version with the public bundle URL, and a new name null', async () => {
    const publishedAt = new Date('2026-09-12T00:00:00Z');
    deps.submissionRepository.list.mockResolvedValue({
      count: 2,
      limit: 10,
      page: 0,
      data: [
        makeRecord({ id: 's-1', name: 'csv-tools' }),
        makeRecord({ id: 's-2', name: 'text-tools' }),
      ],
    });
    deps.submissionRepository.findPackageContexts.mockResolvedValue(
      new Map([
        [
          'csv-tools',
          {
            name: 'csv-tools',
            author: { id: 'user-1', name: 'Ada' },
            versions: [{ version: '1.1.0', publishedAt, bundleHash }],
          },
        ],
      ]),
    );

    const page = await deps.service.list(viewer, {}, params as never);

    expect(page.data[0]?.existingPackage).toEqual({
      author: { id: 'user-1', name: 'Ada' },
      latest: {
        version: '1.1.0',
        publishedAt,
        bundleUrl: `https://public.test/${generateObjectKey(bundleHash)}`,
      },
    });
    expect(page.data[1]?.existingPackage).toBeNull();
  });

  it('keeps a package with no published version as existing, with no latest', async () => {
    deps.submissionRepository.list.mockResolvedValue({
      count: 1,
      limit: 10,
      page: 0,
      data: [makeRecord({ name: 'csv-tools' })],
    });
    deps.submissionRepository.findPackageContexts.mockResolvedValue(
      new Map([
        ['csv-tools', { name: 'csv-tools', author: { id: 'user-1', name: 'Ada' }, versions: [] }],
      ]),
    );

    const page = await deps.service.list(viewer, {}, params as never);

    expect(page.data[0]?.existingPackage).toEqual({
      author: { id: 'user-1', name: 'Ada' },
      latest: null,
    });
  });
});

describe('submissionService.findById', () => {
  const viewer: Viewer = { id: 'user-1', systemRole: 'user' };

  it('is SubmissionNotFoundError when the row is missing or out of scope', async () => {
    deps.submissionRepository.findById.mockResolvedValue(null);

    await expect(deps.service.findById(viewer, 'submission-1')).rejects.toBeInstanceOf(
      SubmissionNotFoundError,
    );
  });

  it('presigns the bundle and lockfile under readable download names', async () => {
    deps.submissionRepository.findById.mockResolvedValue(makeRecord());

    const detail = await deps.service.findById(viewer, 'submission-1');

    expect(detail.bundleUrl).toBe(
      `https://private.test/${generateObjectKey(bundleHash)}?name=my-extension-1.0.0.zip`,
    );
    expect(detail.lockfileUrl).toBe(
      `https://private.test/${generateObjectKey(lockfileHash)}?name=lockfile.json`,
    );
  });

  it('has no lockfile URL before processing stores one', async () => {
    deps.submissionRepository.findById.mockResolvedValue(
      makeRecord({ status: 'pending', lockfileHash: null }),
    );

    const detail = await deps.service.findById(viewer, 'submission-1');

    expect(detail.lockfileUrl).toBeNull();
    expect(deps.fileService.getUrl).toHaveBeenCalledOnce();
  });
});

describe('submissionService.approve', () => {
  it('moves in_review to approved, publishes and emails the submitter', async () => {
    deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord());
    const approved = makeRecord({ status: 'approved', decidedById: 'mod-1', note: 'nice' });
    deps.submissionRepository.transition.mockResolvedValue(approved);

    const entity = await deps.service.approve('submission-1', 'mod-1', 'nice');

    expect(deps.submissionRepository.transition).toHaveBeenCalledWith(
      expect.anything(),
      'submission-1',
      'approved',
      {
        decidedById: 'mod-1',
        decidedAt: expect.any(Date),
        note: 'nice',
      },
    );
    expect(deps.packageService.publish).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ submissionId: 'submission-1', bundleHash, lockfileHash }),
    );
    expect(deps.submissionMailService.notify).toHaveBeenCalledWith(approved, expect.anything());
    expect(entity.status).toBe('approved');
  });

  it.each<SubmissionStatus>(['pending', 'failed', 'approved'])(
    'is a conflict from %s with no package, no transition and no email',
    async (status) => {
      deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord({ status }));

      await expect(deps.service.approve('submission-1', 'mod-1')).rejects.toBeInstanceOf(
        SubmissionConflictError,
      );
      expect(deps.submissionRepository.transition).not.toHaveBeenCalled();
      expect(deps.packageService.publish).not.toHaveBeenCalled();
      expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
    },
  );

  it("is AuthorBannedError for a banned author's in_review submission, which is not moved", async () => {
    deps.submissionRepository.findByIdOrThrow.mockResolvedValue(
      makeRecord({ author: { id: 'user-1', name: 'Ada', banned: true } }),
    );

    await expect(deps.service.approve('submission-1', 'mod-1')).rejects.toBeInstanceOf(
      AuthorBannedError,
    );
    expect(deps.submissionRepository.transition).not.toHaveBeenCalled();
  });

  it('propagates the conflict of a second moderator who lost the guarded update', async () => {
    deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord());
    deps.submissionRepository.transition.mockRejectedValue(
      new SubmissionConflictError('submission-1', 'approved'),
    );

    await expect(deps.service.approve('submission-1', 'mod-1')).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
    expect(deps.packageService.publish).not.toHaveBeenCalled();
  });

  it('is a 409 with no email when the version is already taken at publish', async () => {
    deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord());
    deps.submissionRepository.transition.mockResolvedValue(makeRecord({ status: 'approved' }));
    deps.packageService.publish.mockRejectedValue(
      new PackageVersionTakenError('my-extension', '1.0.0'),
    );

    await expect(deps.service.approve('submission-1', 'mod-1')).rejects.toBeInstanceOf(
      PackageVersionTakenError,
    );
    expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
  });
});

describe('submissionService.reject', () => {
  it('moves in_review to rejected with the note and emails the submitter', async () => {
    deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord());
    deps.submissionRepository.transition.mockResolvedValue(
      makeRecord({ status: 'rejected', note: 'no' }),
    );

    const entity = await deps.service.reject('submission-1', 'mod-1', 'no');

    expect(deps.submissionRepository.transition).toHaveBeenCalledWith(
      expect.anything(),
      'submission-1',
      'rejected',
      {
        decidedById: 'mod-1',
        decidedAt: expect.any(Date),
        note: 'no',
      },
    );
    expect(deps.submissionMailService.notify).toHaveBeenCalledOnce();
    expect(entity.status).toBe('rejected');
  });

  it.each<SubmissionStatus>(['pending', 'processing', 'approved', 'rejected', 'canceled'])(
    'is a conflict from %s with no transition',
    async (status) => {
      deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord({ status }));

      await expect(deps.service.reject('submission-1', 'mod-1', 'no')).rejects.toBeInstanceOf(
        SubmissionConflictError,
      );
      expect(deps.submissionRepository.transition).not.toHaveBeenCalled();
      expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
    },
  );
});

describe('submissionService.cancel', () => {
  it.each<SubmissionStatus>(['pending', 'processing', 'in_review'])(
    'cancels from %s through the author guarded repository call, with no email',
    async (status) => {
      deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord({ status }));
      deps.submissionRepository.cancel.mockResolvedValue(makeRecord({ status: 'canceled' }));

      const entity = await deps.service.cancel('submission-1', 'user-1');

      expect(deps.submissionRepository.cancel).toHaveBeenCalledWith(
        expect.anything(),
        'submission-1',
        'user-1',
      );
      expect(deps.submissionMailService.notify).not.toHaveBeenCalled();
      expect(entity.status).toBe('canceled');
    },
  );

  it.each<SubmissionStatus>(['failed', 'error', 'approved', 'rejected', 'canceled'])(
    'is a conflict from %s with no write',
    async (status) => {
      deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord({ status }));

      await expect(deps.service.cancel('submission-1', 'user-1')).rejects.toBeInstanceOf(
        SubmissionConflictError,
      );
      expect(deps.submissionRepository.cancel).not.toHaveBeenCalled();
    },
  );

  it("propagates the repository's conflict when the actor is not the author", async () => {
    deps.submissionRepository.findByIdOrThrow.mockResolvedValue(makeRecord());
    deps.submissionRepository.cancel.mockRejectedValue(
      new SubmissionConflictError('submission-1', 'canceled'),
    );

    await expect(deps.service.cancel('submission-1', 'user-2')).rejects.toBeInstanceOf(
      SubmissionConflictError,
    );
  });
});
