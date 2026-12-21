import { MEGABYTE, MINUTE_MS } from '#src/shared/utils/consts.ts';
import type { BetterAuthRateLimitOptions } from 'better-auth';

const rules = {
  download: { minimumRatio: 0.8, deduplicationWindowMs: MINUTE_MS },
  limits: {
    fileUpload: {
      maxSizeBytes: 10 * MEGABYTE,
      filesPerUpload: { max: 1 } as MinMax,
      allowedContentTypes: ['application/zip', 'application/octet-stream'] as Array<string>,
    },
    package: {
      nameMaxLength: 64,
      versionMaxLength: 64,
      displayNameMaxLength: 120,
      shortDescriptionMaxLength: 280,
      longDescriptionMaxLength: 20_000,
      homepageMaxLength: 2_048,
      licenseMaxLength: 64,
      contributorMaxLength: 128,
      maxContributors: 32,
    },
    resolve: {
      maxSpecs: 100,
    },
    submission: {
      newcomerOpenMax: 1,
      unpublishedNameOpenMax: 1,
    },
    auth: {
      window: 10,
      max: 100,
      customRules: {
        '/get-session': false,
        '/forget-password': { window: 60, max: 5 },
        '/sign-in': { window: 60, max: 15 },
        '/sign-up': { window: 60, max: 10 },
      },
    } as BetterAuthRateLimitOptions,

    notification: {
      previewLength: 280,
    },

    eventAdmin: {
      dispatchStateMaxEventIdsPerQueue: 1_000,
    },
  },
  reservedPackageNames: [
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
  ] as Array<string>,
  mime: {
    deniedTypes: [
      'application/x-msdownload',
      'application/x-sh',
      'application/x-csh',
      'application/x-executable',
      'application/x-msdos-program',
      'application/x-msi',
      'application/x-apple-diskimage',
      'application/x-bat',
      'application/x-compressed-executable',
      'application/x-debian-package',
      'application/x-dosexec',
      'application/x-rpm',
    ],
    mappedTypes: [
      { pattern: /^text\/plain$/, mapped: 'application/octet-stream' },
      { pattern: /^text\/html$/, mapped: 'application/octet-stream' },
      { pattern: /^application\/javascript$/, mapped: 'application/octet-stream' },
      { pattern: /^application\/x-/, mapped: 'application/octet-stream' },
      { pattern: /^image\/svg\+xml$/, mapped: 'application/octet-stream' },
      { pattern: /^application\/xml/, mapped: 'application/octet-stream' },
    ],
    undetectedTypesDefault: 'application/octet-stream',
  },
  auth: {
    password: { length: { min: 8, max: 128 } },
  },
};

type MinMax = { min?: number; max?: number };

export default rules;
