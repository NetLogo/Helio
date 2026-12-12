import { seededRandom } from '../id.ts';
import type {
  BundleSeed,
  OpenSubmissionStatusLit,
  PackageMetadataSeed,
  PackageSeed,
  SubmissionSeed,
  UserSeed,
  VersionSeed,
} from './types.ts';

export interface GeneratedSizes {
  users: number;
  moderators: number;
  packages: number;
  openSubmissions: number;
}

interface Taken {
  names: ReadonlySet<string>;
  reviewers: ReadonlyArray<string>;
}

const FIRST_NAMES = [
  'Amara',
  'Bruno',
  'Chen',
  'Dalia',
  'Emil',
  'Farah',
  'Gabriel',
  'Hana',
  'Ivan',
  'Jade',
  'Kofi',
  'Lena',
  'Mateo',
  'Nora',
  'Omar',
  'Paula',
  'Quentin',
  'Rosa',
  'Samir',
  'Tara',
  'Ugo',
  'Vera',
  'Wei',
  'Ximena',
  'Yara',
  'Zane',
];
const LAST_NAMES = [
  'Adeyemi',
  'Baker',
  'Castro',
  'Dubois',
  'Eriksen',
  'Fischer',
  'Garcia',
  'Haddad',
  'Ito',
  'Jensen',
  'Kowalski',
  'Larsen',
  'Mensah',
  'Nakamura',
  'Ortiz',
  'Patel',
  'Rossi',
  'Silva',
  'Tanaka',
  'Usman',
  'Varga',
  'Wang',
  'Yilmaz',
  'Zhou',
];
const TOPICS = [
  'agent',
  'graph',
  'grid',
  'stats',
  'geo',
  'sound',
  'json',
  'time',
  'matrix',
  'rng',
  'plot',
  'color',
  'text',
  'path',
  'swarm',
  'epidemic',
  'market',
  'terrain',
  'flock',
  'cellular',
  'diffusion',
  'voting',
  'traffic',
  'ecology',
  'genetic',
];
const SUFFIXES = ['tools', 'utils', 'kit', 'lib', 'helpers', 'core', 'extras', 'lite', 'plus'];
const TOPIC_PHRASES: Record<string, string> = {
  agent: 'agent scheduling and state machines',
  graph: 'graph algorithms over link networks',
  grid: 'neighborhood queries on patch grids',
  stats: 'descriptive statistics and histograms',
  geo: 'geographic coordinates and projections',
  sound: 'sonifying model output',
  json: 'reading and writing JSON',
  time: 'tick-based timers and schedules',
  matrix: 'matrix arithmetic on nested lists',
  rng: 'reproducible random distributions',
  plot: 'custom plot pens and exports',
  color: 'palettes and color scales',
  text: 'string formatting and parsing',
  path: 'pathfinding on patches',
  swarm: 'swarm and aggregation behaviors',
  epidemic: 'compartmental epidemic models',
  market: 'auctions and simple markets',
  terrain: 'heightmaps and terrain generation',
  flock: 'boids-style flocking',
  cellular: 'cellular automata rules',
  diffusion: 'diffusion and evaporation on patches',
  voting: 'opinion dynamics and voting rules',
  traffic: 'road networks and car following',
  ecology: 'predator-prey and resource models',
  genetic: 'genetic algorithms on turtle genomes',
};
const LICENSES = [
  'MIT',
  'MIT',
  'MIT',
  'Apache-2.0',
  'BSD-3-Clause',
  'GPL-3.0-or-later',
  'LGPL-2.1',
];
const REJECTION_NOTES = [
  'The bundle has no README. Please add one describing each procedure.',
  'This duplicates an existing package. Consider contributing there instead.',
  'Procedures are missing documentation in the long description.',
  'The license field does not match the LICENSE file in the bundle.',
  'Please split the unrelated plotting helpers into their own package.',
];
const SCANNER_NOTE = 'Rejected by the virus scanner: Eicar-Test-Signature';
const VALIDATOR_NOTE = 'Rejected by the validator';
const DEAD_LETTER_NOTE = 'Processing gave up after repeated failures';
const OPEN_STATUSES: ReadonlyArray<[OpenSubmissionStatusLit, number]> = [
  ['pending', 0.2],
  ['processing', 0.05],
  ['in_review', 0.25],
  ['rejected', 0.2],
  ['failed', 0.1],
  ['error', 0.05],
  ['canceled', 0.15],
];
const MAX_VERSIONS = 6;
const UNPUBLISH_RATE = 0.06;
const PRERELEASE_RATE = 0.1;
const NEW_VERSION_SHARE = 0.4;
const MIN_ACCOUNT_AGE_DAYS = 30;
const MAX_ACCOUNT_AGE_DAYS = 900;
const MAX_RELEASE_GAP_DAYS = 90;
const OPEN_SUBMISSION_MAX_AGE_DAYS = 60;

type Rng = () => number;

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, pool: ReadonlyArray<T>): T => pool[Math.floor(rng() * pool.length)]!;
const titleCase = (name: string) =>
  name
    .split('-')
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ');

function pickWeighted<T>(rng: Rng, weights: ReadonlyArray<[T, number]>): T {
  let roll = rng();
  for (const [value, weight] of weights) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return weights[weights.length - 1]![0];
}

function generateUsers(rng: Rng, sizes: GeneratedSizes): UserSeed[] {
  const users: UserSeed[] = [];
  for (let i = 0; i < sizes.users; i++) {
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    users.push({
      key: `gen-user-${i}`,
      name: `${first} ${last}`,
      email: `${first}.${last}.${i}@example.com`.toLowerCase(),
      systemRole: i < sizes.moderators ? 'moderator' : 'user',
      createdDaysAgo: int(rng, MIN_ACCOUNT_AGE_DAYS, MAX_ACCOUNT_AGE_DAYS),
    });
  }
  return users;
}

function uniqueNames(rng: Rng, count: number, taken: ReadonlySet<string>): string[] {
  const all = TOPICS.flatMap((topic) => SUFFIXES.map((suffix) => `${topic}-${suffix}`)).filter(
    (name) => !taken.has(name),
  );
  if (count > all.length) throw new Error(`Seed generator has only ${all.length} package names`);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all.slice(0, count);
}

function generateMetadata(rng: Rng, name: string, contributors: string[]): PackageMetadataSeed {
  const [topic] = name.split('-');
  const phrase = TOPIC_PHRASES[topic!]!;
  const display = titleCase(name);
  const procedures = Array.from({ length: int(rng, 2, 5) }, (_, i) => `\`${topic}-op-${i + 1}\``);
  return {
    displayName: display,
    shortDescription: `Procedures for ${phrase}.`,
    longDescription: `# ${display}

Reusable procedures for ${phrase}, extracted from classroom and research models.

## Procedures

${procedures.map((procedure) => `- ${procedure}`).join('\n')}

> Tested with NetLogo 7.
`,
    homepage: rng() < 0.5 ? `https://github.com/example/${name}` : undefined,
    license: pick(rng, LICENSES),
    contributors,
  };
}

function generatedBundle(name: string, version: string, metadata: PackageMetadataSeed): BundleSeed {
  return {
    entries: [
      {
        name: 'README.md',
        content: `# ${metadata.displayName} ${version}\n\n${metadata.shortDescription}\n`,
      },
      {
        name: `${name}.nlm`,
        content: `; ${name} ${version}\n\nto-report ${name}-version\n  report "${version}"\nend\n`,
      },
    ],
  };
}

function nextVersion(rng: Rng, [major, minor, patch]: number[]): number[] {
  const roll = rng();
  if (roll < 0.1) return [major! + 1, 0, 0];
  if (roll < 0.45) return [major!, minor! + 1, 0];
  return [major!, minor!, patch! + 1];
}

function formatVersion(rng: Rng, parts: number[]): string {
  const base = parts.join('.');
  return rng() < PRERELEASE_RATE ? `${base}-beta.${int(rng, 1, 3)}` : base;
}

interface GeneratedPackage {
  seed: PackageSeed;
  lastParts: number[];
}

function generatePackage(
  rng: Rng,
  name: string,
  author: UserSeed,
  users: UserSeed[],
  reviewers: ReadonlyArray<string>,
): GeneratedPackage {
  const contributors = [author.name];
  for (let i = int(rng, 0, 2); i > 0; i--) {
    const other = pick(rng, users).name;
    if (!contributors.includes(other)) contributors.push(other);
  }
  const metadata = generateMetadata(rng, name, contributors);

  const versions: VersionSeed[] = [];
  let parts = rng() < 0.3 ? [0, 1, 0] : [1, 0, 0];
  let createdDaysAgo = int(rng, 2, Math.max(2, author.createdDaysAgo! - 1));
  const count = int(rng, 1, MAX_VERSIONS);
  for (let i = 0; i < count && createdDaysAgo >= 2; i++) {
    const version = formatVersion(rng, parts);
    versions.push({
      version,
      bundle: generatedBundle(name, version, metadata),
      unpublished: rng() < UNPUBLISH_RATE,
      decidedBy: pick(rng, reviewers),
      createdDaysAgo,
    });
    parts = nextVersion(rng, parts);
    createdDaysAgo -= int(rng, 1, MAX_RELEASE_GAP_DAYS);
  }

  return { seed: { name, author: author.key, metadata, versions }, lastParts: parts };
}

function openSubmissionNote(rng: Rng, status: OpenSubmissionStatusLit): string | undefined {
  if (status === 'rejected') return pick(rng, REJECTION_NOTES);
  if (status === 'failed') return rng() < 0.3 ? SCANNER_NOTE : VALIDATOR_NOTE;
  if (status === 'error') return DEAD_LETTER_NOTE;
  return undefined;
}

function generateOpenSubmissions(
  rng: Rng,
  count: number,
  packages: GeneratedPackage[],
  freshNames: string[],
  authors: UserSeed[],
  reviewers: ReadonlyArray<string>,
): SubmissionSeed[] {
  const submissions: SubmissionSeed[] = [];
  const nextParts = new Map(packages.map((pkg) => [pkg.seed.name, pkg.lastParts]));
  let fresh = 0;

  for (let i = 0; i < count; i++) {
    const asNewVersion = rng() < NEW_VERSION_SHARE || fresh >= freshNames.length;
    let name: string;
    let author: string;
    let metadata: PackageMetadataSeed;
    let parts: number[];
    if (asNewVersion) {
      const pkg = pick(rng, packages).seed;
      name = pkg.name;
      author = pkg.author;
      metadata = pkg.metadata;
      parts = nextParts.get(name)!;
      nextParts.set(name, nextVersion(rng, parts));
    } else {
      name = freshNames[fresh++]!;
      const user = pick(rng, authors);
      author = user.key;
      metadata = generateMetadata(rng, name, [user.name]);
      parts = [0, 1, 0];
    }
    const version = parts.join('.');
    const status = pickWeighted(rng, OPEN_STATUSES);
    submissions.push({
      key: `gen-${name}-${version}`,
      author,
      name,
      version,
      status,
      bundle: generatedBundle(name, version, metadata),
      metadata,
      note: openSubmissionNote(rng, status),
      decidedBy: status === 'rejected' ? pick(rng, reviewers) : undefined,
      createdDaysAgo: int(rng, 1, OPEN_SUBMISSION_MAX_AGE_DAYS),
    });
  }
  return submissions;
}

/** Bulk data on top of the hand-written manifest. Deterministic, so reruns upsert the same rows. */
export function generateManifest(sizes: GeneratedSizes, taken: Taken) {
  const rng = seededRandom('nest-generated');
  const users = generateUsers(rng, sizes);
  const reviewers = [
    ...taken.reviewers,
    ...users.filter((u) => u.systemRole === 'moderator').map((u) => u.key),
  ];
  const authors = users.filter((u) => u.systemRole === 'user');

  const names = uniqueNames(rng, sizes.packages + sizes.openSubmissions, taken.names);
  const packageNames = names.slice(0, sizes.packages);
  const freshNames = names.slice(sizes.packages);

  const packages = packageNames
    .map((name) => generatePackage(rng, name, pick(rng, authors), users, reviewers))
    .filter((pkg) => pkg.seed.versions.length > 0);
  const submissions = generateOpenSubmissions(
    rng,
    sizes.openSubmissions,
    packages,
    freshNames,
    authors,
    reviewers,
  );

  return { users, packages: packages.map((pkg) => pkg.seed), submissions };
}
