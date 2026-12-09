import { Type } from 'typebox';
import { submissionResponseDtoSchema } from '#src/modules/submission/dtos/submission.response.dto.ts';
import { paginatedResponseBaseSchema } from '#src/shared/api/paginated.response.base.ts';

export const submissionPaginatedResponseSchema = Type.Intersect([
  paginatedResponseBaseSchema,
  Type.Object({
    data: Type.Array(submissionResponseDtoSchema),
  }),
]);
