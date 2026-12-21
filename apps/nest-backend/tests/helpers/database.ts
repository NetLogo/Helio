import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '#prisma/client';

function getTestUrl() {
  const value = process.env['TEST_DATABASE_URL'];
  if (!value) throw new Error('Set TEST_DATABASE_URL to a local PostgreSQL database');
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.search
  ) {
    throw new Error('TEST_DATABASE_URL must use loopback without query parameters');
  }
  return url;
}

function createClient(connectionString: string) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export async function createTestDatabase() {
  const target = getTestUrl();
  const admin = createClient(target.href);
  const name = `nest_test_${randomUUID().replaceAll('-', '')}`;
  target.pathname = `/${name}`;
  const url = target.href;
  const db = createClient(url);
  let created = false;

  async function close() {
    try {
      await db.$disconnect();
      if (created) await admin.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    } finally {
      await admin.$disconnect();
    }
  }

  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
    created = true;
    await promisify(execFile)('prisma', ['migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
    });
    return { db, url, close };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function seedPackage(db: PrismaClient, name: string, hash: string, publishedAt: Date) {
  const row = await seedVersion(db, name, { version: '1.0.0', bundleHash: hash, publishedAt });
  return row.packageId;
}

type VersionFixture = {
  version: string;
  bundleHash: string;
  lockfileHash?: string;
  publishedAt: Date | null;
  authorId?: string;
};

export async function seedVersion(db: PrismaClient, name: string, input: VersionFixture) {
  const { version, bundleHash, publishedAt } = input;
  const pkg = await db.package.upsert({
    where: { name },
    create: {
      name,
      author: input.authorId
        ? { connect: { id: input.authorId } }
        : { create: { name: 'Test author', email: name + '@example.test' } },
    },
    update: {},
  });
  const metadata = {
    version,
    displayName: name,
    shortDescription: 'Test package',
    longDescription: 'Test package',
    contributors: '',
    license: 'MIT',
    bundleHash,
    lockfileHash:
      input.lockfileHash ?? (bundleHash === 'f'.repeat(64) ? 'e'.repeat(64) : 'f'.repeat(64)),
  };
  const submission = await db.submission.create({
    data: { ...metadata, name, authorId: pkg.authorId, status: 'approved' },
  });
  return db.packageVersion.create({
    data: {
      ...metadata,
      packageId: pkg.id,
      submissionId: submission.id,
      status: publishedAt ? 'published' : 'pending',
      publishedAt,
    },
  });
}
