import type { UserEventPayloads } from '#src/modules/user/user.events.ts';

export type EventPayloads = UserEventPayloads;

export type EventType = keyof EventPayloads;
