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
  name: Type.Union([Type.Literal('available'), Type.Literal('owned'), Type.Literal('taken')]),
  version: Type.Optional(Type.Union([Type.Literal('free'), Type.Literal('taken')])),
});

export const resolveResultDtoSchema = Type.Object({
  name: Type.String({ examples: ['gis-tools'] }),
  version: Type.Union([Type.String(), Type.Null()], {
    description: 'The requested version, null when the spec asked for the latest',
  }),
  status: Type.Union(
    [Type.Literal('published'), Type.Literal('unpublished'), Type.Literal('unknown')],
    {
      description:
        'published: resolved holds the version to install. unpublished: the package exists but no published version matches the spec. unknown: no package has this name.',
    },
  ),
  resolved: Type.Optional(
    Type.Object({
      version: Type.String({ examples: ['1.0.0'] }),
      bundleUrl: Type.String({ format: 'uri' }),
      lockfileUrl: Type.String({ format: 'uri' }),
    }),
  ),
});

export const resolveResponseDtoSchema = Type.Object({
  results: Type.Array(resolveResultDtoSchema, {
    description: 'One result per spec, in request order',
  }),
});
