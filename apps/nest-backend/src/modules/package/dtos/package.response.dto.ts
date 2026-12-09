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

export const packageAvailabilityResponseDtoSchema = Type.Object({
  name: Type.Union([Type.Literal('available'), Type.Literal('owned'), Type.Literal('taken')]),
  version: Type.Optional(Type.Union([Type.Literal('free'), Type.Literal('taken')])),
});
