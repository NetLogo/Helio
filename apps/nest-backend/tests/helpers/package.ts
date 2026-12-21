import { readFile } from 'node:fs/promises';
import { seedVersion } from './database.ts';
import type { suite } from './server.ts';

export async function publishFixture(
  { app, db }: ReturnType<typeof suite>,
  name: string,
  version: string,
  authorId?: string,
) {
  const { fileService, packageService } = app.diContainer.cradle;
  const zip = await readFile('prisma/seed/files/csv-tools-' + version + '.zip');
  const lock = Buffer.from(JSON.stringify({ name, version }));
  const bundle = await fileService.store(zip, 'application/zip');
  const lockfile = await fileService.store(lock, 'application/json');
  const row = await seedVersion(db, name, {
    version,
    authorId,
    bundleHash: bundle.hash,
    lockfileHash: lockfile.hash,
    publishedAt: null,
  });
  await packageService.publishVersion(row.id);
  return row;
}
