import { Type, type Static } from 'typebox';
import { submissionStatusSchema } from '#src/modules/submission/submission.schemas.ts';

const dateTimeSchema = Type.String({ format: 'date-time' });
const nullableString = Type.Union([Type.String(), Type.Null()]);

export const submissionResponseDtoSchema = Type.Object({
  id: Type.String(),
  status: submissionStatusSchema,
  author: Type.Object({ id: Type.String(), name: nullableString }),
  name: Type.String({ examples: ['gis-tools'] }),
  version: Type.String({ examples: ['1.0.0'] }),
  displayName: Type.String(),
  shortDescription: Type.String(),
  longDescription: Type.String(),
  contributors: Type.Array(Type.String()),
  homepage: nullableString,
  license: Type.String(),
  bundleHash: Type.String(),
  lockfileHash: nullableString,
  processingResult: Type.Unknown(),
  scanResult: Type.Unknown(),
  note: Type.Union([Type.String(), Type.Null()], {
    description: 'Automated when decidedById is null',
  }),
  decidedById: nullableString,
  decidedAt: Type.Union([dateTimeSchema, Type.Null()]),
  createdAt: dateTimeSchema,
  updatedAt: dateTimeSchema,
  canCancel: Type.Boolean({
    description: 'The viewer is the author and the status allows a cancel',
  }),
  canDecide: Type.Boolean({ description: 'The viewer moderates and the submission is in review' }),
});

export type SubmissionResponseDto = Static<typeof submissionResponseDtoSchema>;

const existingPackageSchema = Type.Union(
  [
    Type.Object({
      author: Type.Object({ id: Type.String(), name: nullableString }),
      sameAuthor: Type.Boolean({ description: 'The package owner is the submission author' }),
      latest: Type.Union([
        Type.Object({
          version: Type.String(),
          publishedAt: dateTimeSchema,
          bundleUrl: Type.String({ format: 'uri' }),
        }),
        Type.Null(),
      ]),
    }),
    Type.Null(),
  ],
  {
    description:
      'The registry package with the submission name, null for a new name. latest is its newest published version, if any.',
  },
);

export const submissionListItemResponseDtoSchema = Type.Object({
  ...submissionResponseDtoSchema.properties,
  existingPackage: existingPackageSchema,
});

export type SubmissionListItemResponseDto = Static<typeof submissionListItemResponseDtoSchema>;

export const submissionDetailResponseDtoSchema = Type.Object({
  ...submissionListItemResponseDtoSchema.properties,
  bundleUrl: Type.String({ format: 'uri' }),
  lockfileUrl: Type.Union([Type.String({ format: 'uri' }), Type.Null()]),
});

export type SubmissionDetailResponseDto = Static<typeof submissionDetailResponseDtoSchema>;
