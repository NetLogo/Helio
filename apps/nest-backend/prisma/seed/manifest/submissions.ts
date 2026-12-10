import type { PackageMetadataSeed, SubmissionSeed } from './types.ts';
import { PACKAGES } from './packages.ts';

function metadataOf(name: string): PackageMetadataSeed {
  const pkg = PACKAGES.find((candidate) => candidate.name === name);
  if (!pkg) throw new Error(`Seed submission references unknown package: "${name}"`);
  return pkg.metadata;
}

export const SUBMISSIONS: SubmissionSeed[] = [
  {
    key: 'csv-tools-1.2.0',
    author: 'priya',
    name: 'csv-tools',
    version: '1.2.0',
    status: 'in_review',
    bundle: { fixture: 'csv-tools-1.2.0.zip' },
    metadata: metadataOf('csv-tools'),
    createdDaysAgo: 2,
  },
  {
    key: 'gis-helpers-1.0.1',
    author: 'sofia',
    name: 'gis-helpers',
    version: '1.0.1',
    status: 'pending',
    bundle: { fixture: 'gis-helpers-1.0.1.zip' },
    metadata: metadataOf('gis-helpers'),
    createdDaysAgo: 0,
  },
  {
    key: 'color-schemes-1.0.0',
    author: 'yusuf',
    name: 'color-schemes',
    version: '1.0.0',
    status: 'processing',
    bundle: { fixture: 'color-schemes-1.0.0.zip' },
    metadata: {
      displayName: 'Color Schemes',
      shortDescription: 'Colorblind-safe palettes for patches and turtles.',
      longDescription: 'Named palettes from ColorBrewer, mapped to NetLogo RGB lists.',
      license: 'MIT',
      contributors: ['Yusuf Demir'],
    },
    createdDaysAgo: 0,
  },
  {
    key: 'string-utils-0.1.0',
    author: 'sofia',
    name: 'string-utils',
    version: '0.1.0',
    status: 'rejected',
    bundle: { fixture: 'string-utils-0.1.0.zip' },
    metadata: {
      displayName: 'String Utils',
      shortDescription: 'Split, join and pad strings.',
      longDescription: 'Split, join, trim and pad strings.',
      license: 'MIT',
      contributors: ['Sofia Lindgren'],
    },
    note: 'Duplicates the string primitives added in NetLogo 7. Please resubmit with only the padding helpers.',
    decidedBy: 'marco',
    createdDaysAgo: 30,
  },
  {
    key: 'turtle-trails-1.0.0',
    author: 'yusuf',
    name: 'turtle-trails',
    version: '1.0.0',
    status: 'failed',
    bundle: { fixture: 'turtle-trails-1.0.0.zip' },
    metadata: {
      displayName: 'Turtle Trails',
      shortDescription: 'Fading pen trails for moving turtles.',
      longDescription: 'Draws trails that fade over a configurable number of ticks.',
      license: 'MIT',
      contributors: ['Yusuf Demir'],
    },
    note: 'Rejected by the validator',
    createdDaysAgo: 8,
  },
  {
    key: 'time-series-0.1.0',
    author: 'liam',
    name: 'time-series',
    version: '0.1.0',
    status: 'error',
    bundle: { fixture: 'time-series-0.1.0.zip' },
    metadata: {
      displayName: 'Time Series',
      shortDescription: 'Rolling means and lags over tick-indexed lists.',
      longDescription: 'Rolling windows, lags and differences for values recorded each tick.',
      license: 'Apache-2.0',
      contributors: ['Liam Novak'],
    },
    note: 'Processing gave up after repeated failures',
    createdDaysAgo: 5,
  },
  {
    key: 'matrix-ops-0.3.0',
    author: 'priya',
    name: 'matrix-ops',
    version: '0.3.0',
    status: 'canceled',
    bundle: { fixture: 'matrix-ops-0.3.0.zip' },
    metadata: {
      displayName: 'Matrix Ops',
      shortDescription: 'Extra reporters on top of the matrix extension.',
      longDescription: 'Kronecker products, row sums and column sums.',
      license: 'MIT',
      contributors: ['Priya Raman'],
    },
    createdDaysAgo: 15,
  },
];
