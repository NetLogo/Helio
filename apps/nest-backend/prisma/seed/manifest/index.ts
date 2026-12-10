import { generateManifest } from './generated.ts';
import { PACKAGES as CURATED_PACKAGES } from './packages.ts';
import { SUBMISSIONS as CURATED_SUBMISSIONS } from './submissions.ts';
import { USERS as CURATED_USERS } from './users.ts';

export * from './types.ts';
export { DEV_PASSWORD } from './users.ts';

const GENERATED_SIZES = { users: 40, moderators: 2, packages: 80, openSubmissions: 120 };

const generated = generateManifest(GENERATED_SIZES, {
  names: new Set([...CURATED_PACKAGES, ...CURATED_SUBMISSIONS].map((seed) => seed.name)),
  reviewers: CURATED_USERS.filter((user) => user.systemRole).map((user) => user.key),
});

export const USERS = [...CURATED_USERS, ...generated.users];
export const PACKAGES = [...CURATED_PACKAGES, ...generated.packages];
export const SUBMISSIONS = [...CURATED_SUBMISSIONS, ...generated.submissions];
