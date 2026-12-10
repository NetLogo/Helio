import { ObjectUploader } from './assets.ts';
import { loadPackages, loadSubmissions, loadUsers } from './loaders.ts';
import { DEV_PASSWORD, PACKAGES, SUBMISSIONS, USERS } from './manifest/index.ts';
import { prisma } from './providers.ts';

async function main() {
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error(
      'Refusing to seed: the seed sets a shared dev password on every seeded account.',
    );
  }
  console.log('Seeding database from manifest...');
  const uploader = new ObjectUploader();

  const users = await loadUsers(USERS, DEV_PASSWORD);
  console.log(`  ✓ ${users.size} users with credential accounts`);
  console.log(
    `    sign in as any seeded user, e.g. ada@example.com, with password "${DEV_PASSWORD}"`,
  );

  const packages = await loadPackages(PACKAGES, users, uploader);
  console.log(
    `  ✓ ${packages.packages} packages, ${packages.versions} versions with approved submissions`,
  );

  const submissions = await loadSubmissions(SUBMISSIONS, users, uploader);
  console.log(`  ✓ ${submissions} open or closed submissions without a version`);
  console.log(`  ✓ ${uploader.count} objects uploaded to storage`);

  console.log('\nSeed completed successfully.');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
