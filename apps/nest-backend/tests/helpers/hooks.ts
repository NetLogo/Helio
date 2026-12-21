import { AfterAll, Before, BeforeAll, setDefaultTimeout } from '@cucumber/cucumber';
import { externalServices } from './external.ts';
import { openSuite, suite } from './server.ts';
import { clearBuckets } from './storage.ts';

setDefaultTimeout(30_000);
BeforeAll(openSuite);
Before(async () => {
  const { app, db, external } = suite();
  await app.diContainer.cradle.boss.deleteAllJobs();
  await db.$executeRawUnsafe('TRUNCATE "User", "Verification", "Event" CASCADE');
  await clearBuckets();
  Object.assign(external, externalServices());
});
AfterAll(async () => suite()?.close());
