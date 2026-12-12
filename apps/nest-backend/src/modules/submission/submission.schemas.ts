import { Type, type Static } from 'typebox';
import { SubmissionStatus } from '#prisma/index';
import { paginatedQueryRequestDtoSchema } from '#src/shared/api/paginated-query.request.dto.ts';

export const submissionListQuerySchema = Type.Object(
  {
    ...paginatedQueryRequestDtoSchema.properties,
    status: Type.Optional(Type.Enum(SubmissionStatus)),
    order: Type.Optional(
      Type.Union([Type.Literal('asc'), Type.Literal('desc')], {
        description: 'Order by submission time; desc (newest first) when omitted',
      }),
    ),
    authorId: Type.Optional(
      Type.String({ description: 'Narrows the list; never widens what the viewer may see' }),
    ),
  },
  { additionalProperties: false },
);

export const submissionIdParamsSchema = Type.Object({
  id: Type.String({ minLength: 1 }),
});

export const submissionUploadFieldsSchema = Type.Object({
  metadata: Type.String({
    description: 'The submission metadata as JSON, sent before the file part',
  }),
});
export type SubmissionUploadFields = Static<typeof submissionUploadFieldsSchema>;

export const approveSubmissionBodySchema = Type.Union([
  Type.Object({ note: Type.Optional(Type.String({ minLength: 1 })) }),
  Type.Null(),
]);

export const rejectSubmissionBodySchema = Type.Object({
  note: Type.String({ minLength: 1 }),
});
