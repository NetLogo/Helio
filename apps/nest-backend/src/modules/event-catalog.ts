export type EventPayloads = Record<string, Record<string, string | number | boolean | null>>;

export type EventType = keyof EventPayloads;
