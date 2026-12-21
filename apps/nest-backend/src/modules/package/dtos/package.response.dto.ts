import { Type, type Static } from 'typebox';

const dateTimeSchema = Type.String({ format: 'date-time' });

export const packageAuthorDtoSchema = Type.Object({
  id: Type.String(),
  name: Type.Union([Type.String(), Type.Null()]),
});

export const packageListItemResponseDtoSchema = Type.Object({
  name: Type.String({ examples: ['gis-tools'] }),
  displayName: Type.String(),
  shortDescription: Type.String(),
  author: packageAuthorDtoSchema,
  downloads30d: Type.Integer({
    minimum: 0,
    description: 'Downloads over the last 30 completed UTC days',
  }),
  versions: Type.Array(Type.String(), { description: 'Published versions, newest first' }),
  publishedAt: dateTimeSchema,
});

export type PackageListItemResponseDto = Static<typeof packageListItemResponseDtoSchema>;

export const packageVersionResponseDtoSchema = Type.Object({
  name: Type.String({ examples: ['gis-tools'] }),
  version: Type.String({ examples: ['1.0.0'], description: 'The version string as submitted' }),
  displayName: Type.String(),
  shortDescription: Type.String(),
  longDescription: Type.String(),
  homepage: Type.Union([Type.String(), Type.Null()]),
  license: Type.String(),
  contributors: Type.Array(Type.String()),
  publishedAt: dateTimeSchema,
  bundleUrl: Type.String({ format: 'uri' }),
  lockfileUrl: Type.String({ format: 'uri' }),
});

export type PackageVersionResponseDto = Static<typeof packageVersionResponseDtoSchema>;

export const packageDetailResponseDtoSchema = Type.Object({
  name: Type.String({ examples: ['gis-tools'] }),
  author: packageAuthorDtoSchema,
  latest: packageVersionResponseDtoSchema,
  versions: Type.Array(Type.Object({ version: Type.String(), publishedAt: dateTimeSchema }), {
    description: 'Published versions, newest first',
  }),
});

export type PackageDetailResponseDto = Static<typeof packageDetailResponseDtoSchema>;

export const publishableResponseDtoSchema = Type.Object({
  name: Type.Enum(['available', 'owned', 'taken'], {
    type: 'string',
    'x-enumDescriptions': {
      available: 'No one owns this package name.',
      owned: 'You own this package name.',
      taken: 'Another user owns this package name.',
    },
  }),
  version: Type.Optional(
    Type.Enum(['free', 'taken'], {
      type: 'string',
      'x-enumDescriptions': {
        free: 'This package has never used this version.',
        taken: 'This version has already been used, even if it was later unpublished.',
      },
    }),
  ),
});

const requestedPackage = {
  name: Type.String({ examples: ['gis-tools'] }),
  version: Type.Union([Type.String(), Type.Null()], {
    description: 'The requested version, null when the spec asked for the latest',
  }),
};

export const resolveResultDtoSchema = Type.Union([
  Type.Object(
    {
      ...requestedPackage,
      status: Type.Literal('published', { description: 'resolved holds the version to install' }),
      resolved: Type.Object({
        version: Type.String({ examples: ['1.0.0'] }),
        bundleUrl: Type.String({ format: 'uri' }),
        lockfileUrl: Type.String({ format: 'uri' }),
      }),
    },
    { title: 'Published package' },
  ),
  Type.Object(
    {
      ...requestedPackage,
      status: Type.Enum(['unpublished', 'unknown'], {
        type: 'string',
        'x-enumDescriptions': {
          unpublished: 'The package exists, but no published version matches the spec.',
          unknown: 'No package has this name.',
        },
      }),
    },
    { title: 'Unpublished or unknown package', additionalProperties: false },
  ),
]);

export const resolveResponseDtoSchema = Type.Object({
  results: Type.Array(resolveResultDtoSchema, {
    description: 'One result per spec, in request order',
  }),
});
