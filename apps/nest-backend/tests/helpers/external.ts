import { once } from 'node:events';
import { createServer } from 'node:net';
import type Mail from 'nodemailer/lib/mailer/index.js';
import { telemetryPage } from './telemetry.ts';

export function externalServices() {
  return {
    mail: [] as Array<Mail.Options>,
    scan: async (): Promise<
      { infected: false } | { infected: true; signature: string } | null
    > => ({
      infected: false,
    }),
    verify: async (_form: FormData) => Response.json({ lockfile: '{}' }),
    telemetry: () => telemetryPage([]),
  };
}

type External = ReturnType<typeof externalServices>;

export async function startScanner(external: External) {
  const server = createServer((socket) => {
    const header = Buffer.from('nINSTREAM\n').length;
    let data = Buffer.alloc(0);
    socket.on('data', async (chunk: Buffer) => {
      data = Buffer.concat([data, chunk]);
      if (data.length === 6 && data.toString() === 'nPING\n') {
        socket.end('PONG\n');
        return;
      }
      if (data.length < header + 4 || data.length < header + 8 + data.readUInt32BE(header)) return;
      const verdict = await external.scan();
      if (!verdict) {
        socket.end();
        return;
      }
      socket.end(verdict.infected ? 'stream: ' + verdict.signature + ' FOUND\n' : 'stream: OK\n');
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing scanner address');
  return { port: address.port, close: () => server.close() };
}

export function mockFetch(external: External, storageUrl: string) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === storageUrl) return realFetch(input, init);
    if (url.hostname === 'api.cloudflare.com') return external.telemetry();
    if (url.hostname === 'challenges.cloudflare.com') {
      return Response.json({
        success: init?.body instanceof URLSearchParams && init.body.get('response') === 'valid',
      });
    }
    if (url.pathname === '/verify' && init?.body instanceof FormData)
      return external.verify(init.body);
    throw new Error('Unexpected external request to ' + url.hostname);
  };
  return () => {
    globalThis.fetch = realFetch;
  };
}
