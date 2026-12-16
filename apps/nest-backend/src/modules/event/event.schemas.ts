import { Type, type Static } from 'typebox';
import { paginatedQueryRequestDtoSchema } from '#src/shared/api/paginated-query.request.dto.ts';

export const DISPATCH_FILTER_DESCRIPTIONS = {
  retry: 'The dispatch job is waiting for another attempt.',
  dead: 'The dispatch job reached the dead-letter queue.',
};

export const eventAdminQuerySchema = Type.Intersect([
  paginatedQueryRequestDtoSchema,
  Type.Object({
    type: Type.Optional(Type.String({ description: 'Filter by event type' })),
    resourceType: Type.Optional(Type.String({ description: 'Filter by resource type' })),
    dispatchState: Type.Optional(
      Type.Enum(['retry', 'dead'], {
        type: 'string',
        description: 'Filter by the state of the dispatch job',
        'x-enumDescriptions': DISPATCH_FILTER_DESCRIPTIONS,
      }),
    ),
  }),
]);
export type EventAdminQuery = Static<typeof eventAdminQuerySchema>;
