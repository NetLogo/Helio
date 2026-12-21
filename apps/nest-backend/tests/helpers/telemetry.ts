import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';

export function accessLog(hash: string, time: number, bytes = 100) {
  return {
    $metadata: { id: String(time), timestampNs: String(time) + '000000' },
    source: {
      bucket: 'nest-public',
      interface: 'Public',
      action: 'GetObject',
      requestMetadata: { ip: '192.0.2.1' },
      resource: { key: generateObjectKey(hash), size: 100 },
      response: { status: bytes === 100 ? 200 : 206, bytes },
    },
  };
}

export function telemetryPage(events: Array<ReturnType<typeof accessLog>>) {
  return Response.json({ success: true, result: { events: { events } } });
}
