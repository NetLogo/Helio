import { Type, type Static } from 'typebox';

const bytes = Type.Integer({ minimum: 0 });

export const R2_ACCESS_LOG = Type.Object({
  bucket: Type.String(),
  interface: Type.String(),
  action: Type.String(),
  requestMetadata: Type.Object({ ip: Type.Optional(Type.String()) }),
  resource: Type.Object({ key: Type.String(), size: bytes }),
  response: Type.Object({ bytes, status: Type.Integer() }),
  $metadata: Type.Object({
    id: Type.String({ minLength: 1 }),
    timestampNs: Type.String({ pattern: '^[0-9]+$' }),
  }),
});

export type R2AccessLog = Static<typeof R2_ACCESS_LOG>;

const telemetryEvent = Type.Object({
  source: Type.Optional(Type.Unknown()),
  timestamp: Type.Optional(Type.Integer({ minimum: 0 })),
  $metadata: Type.Object({ timestampNs: Type.Optional(Type.String()) }),
});

export type TelemetryEvent = Static<typeof telemetryEvent>;

export const TELEMETRY_RESPONSE = Type.Object({
  success: Type.Literal(true),
  result: Type.Object({
    events: Type.Object({ events: Type.Array(telemetryEvent) }),
  }),
});
