import { Type, type Static } from 'typebox';
import { DISPATCH_FILTER_DESCRIPTIONS } from '#src/modules/event/event.schemas.ts';
import { idSchema } from '#src/shared/utils/id.ts';

export const eventResponseDtoSchema = Type.Object({
  id: idSchema(),
  type: Type.String(),
  actorId: Type.String(),
  resourceType: Type.String(),
  resourceId: Type.String(),
  payload: Type.Record(Type.String(), Type.Unknown()),
  createdAt: Type.String({ format: 'date-time' }),
});

export type EventResponseDto = Static<typeof eventResponseDtoSchema>;

export const eventDispatchDtoSchema = Type.Object({
  subscriber: Type.String(),
  state: Type.Enum(['created', 'retry', 'active', 'completed', 'cancelled', 'failed', 'dead'], {
    type: 'string',
    'x-enumDescriptions': {
      created: 'The job is waiting for its first attempt.',
      active: 'A worker is handling the event.',
      completed: 'The worker finished successfully.',
      cancelled: 'The job was canceled.',
      failed: 'The job failed in the subscriber queue.',
      ...DISPATCH_FILTER_DESCRIPTIONS,
    },
  }),
  attempts: Type.Union([Type.Integer(), Type.Null()]),
  lastError: Type.Union([Type.String(), Type.Null()]),
});

export const adminEventResponseDtoSchema = Type.Object({
  ...eventResponseDtoSchema.properties,
  dispatches: Type.Array(eventDispatchDtoSchema),
});
