import { Type } from 'typebox';
import { packageListItemResponseDtoSchema } from '#src/modules/package/dtos/package.response.dto.ts';
import { paginatedResponseBaseSchema } from '#src/shared/api/paginated.response.base.ts';

export const packagePaginatedResponseSchema = Type.Intersect([
  paginatedResponseBaseSchema,
  Type.Object({
    data: Type.Array(packageListItemResponseDtoSchema),
  }),
]);
