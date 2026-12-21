import { hashPassword } from 'better-auth/crypto';
import type { Prisma } from '#prisma/client';
import {
  generateBundleDownloadName,
  joinContributors,
  LOCKFILE_DOWNLOAD_NAME,
} from '#src/modules/package/domain/package.domain.ts';
import { readBundle, stubLockfile, type ObjectUploader } from './assets.ts';
import { seedId } from './id.ts';
import type {
  OpenSubmissionStatusLit,
  PackageMetadataSeed,
  PackageSeed,
  SubmissionSeed,
  UserSeed,
} from './manifest/index.ts';
import { prisma } from './providers.ts';

const DAY = 86_400_000;
const REVIEW_DELAY_DAYS = 1;
const NOW = Date.now();
const daysAgo = (n: number) => new Date(NOW - n * DAY);

const ACCEPTED_RESULT = { stub: true, verdict: 'accepted' };
const REJECTED_RESULT = { stub: true, verdict: 'rejected', reason: 'rejected by the stub' };
const PROCESSED_STATUSES: ReadonlySet<OpenSubmissionStatusLit> = new Set(['in_review', 'rejected']);

export type IdMap = Map<string, string>;

function mustGet(map: IdMap, key: string, kind: string): string {
  const id = map.get(key);
  if (!id) throw new Error(`Seed manifest references unknown ${kind}: "${key}"`);
  return id;
}

function metadataColumns(metadata: PackageMetadataSeed) {
  return {
    displayName: metadata.displayName,
    shortDescription: metadata.shortDescription,
    longDescription: metadata.longDescription,
    homepage: metadata.homepage ?? null,
    license: metadata.license,
    contributors: joinContributors(metadata.contributors),
  };
}

export async function loadUsers(users: UserSeed[], password: string): Promise<IdMap> {
  const map: IdMap = new Map();
  const passwordHash = await hashPassword(password);

  for (const user of users) {
    const id = seedId('user', user.key);
    map.set(user.key, id);
    const systemRole = user.systemRole ?? 'user';
    const profile = {
      name: user.name,
      email: user.email,
      emailVerified: true,
      systemRole,
      role: systemRole === 'user' ? null : systemRole,
    };

    await prisma.user.upsert({
      where: { id },
      update: profile,
      create: { id, createdAt: daysAgo(user.createdDaysAgo ?? 365), ...profile },
    });

    const accountId = seedId('account', user.key);
    await prisma.account.upsert({
      where: { id: accountId },
      update: { password: passwordHash },
      create: {
        id: accountId,
        userId: id,
        accountId: id,
        providerId: 'credential',
        password: passwordHash,
      },
    });
  }

  return map;
}

async function seedDownloadHistory(packageId: string, daysPublished: number) {
  const data = [];
  for (let day = 1; day <= Math.min(daysPublished, 90); day++) {
    const date = daysAgo(day);
    date.setUTCHours(0, 0, 0, 0);
    const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
    const baseline = Math.floor((daysPublished + day) / 10);
    const spike = day === 7 ? 30 : 0;
    const downloads = Math.floor((baseline + (day % 5)) * (weekend ? 0.2 : 1)) + spike;
    if (downloads > 0) data.push({ packageId, date, downloads });
  }
  await prisma.packageDownloadStatistic.createMany({ data, skipDuplicates: true });
}

export async function loadPackages(
  packages: PackageSeed[],
  users: IdMap,
  uploader: ObjectUploader,
): Promise<{ packages: number; versions: number }> {
  let versions = 0;

  for (const pkg of packages) {
    const authorId = mustGet(users, pkg.author, 'user');
    const firstCreatedDaysAgo = Math.max(...pkg.versions.map((v) => v.createdDaysAgo));
    const { id: packageId } = await prisma.package.upsert({
      where: { name: pkg.name },
      update: { authorId },
      create: {
        id: seedId('package', pkg.name),
        name: pkg.name,
        authorId,
        createdAt: daysAgo(firstCreatedDaysAgo - REVIEW_DELAY_DAYS),
      },
    });

    for (const seed of pkg.versions) {
      const {
        version,
        bundle: bundleSeed,
        unpublished,
        decidedBy,
        createdDaysAgo,
        ...overrides
      } = seed;
      const bundle = await readBundle(bundleSeed);
      const lockfile = stubLockfile(bundle.hash);
      await uploader.putPrivate(bundle);
      await uploader.putPrivate(lockfile);
      if (!unpublished) {
        await uploader.putPublic(bundle, generateBundleDownloadName(pkg.name, version));
        await uploader.putPublic(lockfile, LOCKFILE_DOWNLOAD_NAME);
      }

      const metadata = metadataColumns({ ...pkg.metadata, ...overrides });
      const createdAt = daysAgo(createdDaysAgo);
      const decidedAt = daysAgo(createdDaysAgo - REVIEW_DELAY_DAYS);
      const submissionId = seedId('submission', pkg.name, version);
      const submission = {
        status: 'approved',
        authorId,
        name: pkg.name,
        version,
        ...metadata,
        bundleHash: bundle.hash,
        lockfileHash: lockfile.hash,
        processingResult: ACCEPTED_RESULT,
        decidedById: mustGet(users, decidedBy, 'user'),
        decidedAt,
      } satisfies Prisma.SubmissionUncheckedUpdateInput;
      await prisma.submission.upsert({
        where: { id: submissionId },
        update: submission,
        create: { id: submissionId, createdAt, ...submission },
      });

      const versionId = seedId('version', pkg.name, version);
      const row = {
        packageId,
        version,
        status: unpublished ? 'unpublished' : 'published',
        ...metadata,
        submissionId,
        bundleHash: bundle.hash,
        lockfileHash: lockfile.hash,
        publishedAt: decidedAt,
      } satisfies Prisma.PackageVersionUncheckedUpdateInput;
      await prisma.packageVersion.upsert({
        where: { id: versionId },
        update: row,
        create: { id: versionId, createdAt: decidedAt, ...row },
      });
      versions += 1;
    }
    await seedDownloadHistory(packageId, firstCreatedDaysAgo - REVIEW_DELAY_DAYS);
  }

  return { packages: packages.length, versions };
}

function processingColumns(status: OpenSubmissionStatusLit, lockfileHash: string) {
  if (PROCESSED_STATUSES.has(status)) return { lockfileHash, processingResult: ACCEPTED_RESULT };
  if (status === 'failed') return { lockfileHash: null, processingResult: REJECTED_RESULT };
  return { lockfileHash: null, processingResult: undefined };
}

export async function loadSubmissions(
  submissions: SubmissionSeed[],
  users: IdMap,
  uploader: ObjectUploader,
): Promise<number> {
  for (const seed of submissions) {
    const bundle = await readBundle(seed.bundle);
    const lockfile = stubLockfile(bundle.hash);
    await uploader.putPrivate(bundle);
    const processing = processingColumns(seed.status, lockfile.hash);
    if (processing.lockfileHash) await uploader.putPrivate(lockfile);

    const id = seedId('submission', seed.key);
    const createdAt = daysAgo(seed.createdDaysAgo);
    const submission = {
      status: seed.status,
      authorId: mustGet(users, seed.author, 'user'),
      name: seed.name,
      version: seed.version,
      ...metadataColumns(seed.metadata),
      bundleHash: bundle.hash,
      ...processing,
      note: seed.note ?? null,
      decidedById: seed.decidedBy ? mustGet(users, seed.decidedBy, 'user') : null,
      decidedAt: seed.decidedBy ? daysAgo(seed.createdDaysAgo - REVIEW_DELAY_DAYS) : null,
    } satisfies Prisma.SubmissionUncheckedUpdateInput;
    await prisma.submission.upsert({
      where: { id },
      update: submission,
      create: { id, createdAt, ...submission },
    });
  }

  return submissions.length;
}
