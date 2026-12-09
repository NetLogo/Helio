import { describe, it, expect, afterEach } from 'vitest';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { makeClamdScanner } from '#src/lib/clamd.ts';

// Reply bytes as clamd 1.x sends them to n-prefixed commands: one line ending in a newline, no NUL.
const replies = {
  clean: Buffer.from('stream: OK\n'),
  infected: Buffer.from('stream: Eicar-Test-Signature FOUND\n'),
  sizeLimit: Buffer.from('INSTREAM size limit exceeded. ERROR\n'),
  pong: Buffer.from('PONG\n'),
};

type FakeClamd = { port: number; received: () => Buffer };

let server: Server | undefined;

function isCompleteRequest(request: Buffer): boolean {
  return request.toString() === 'nPING\n' || request.subarray(-4).equals(Buffer.alloc(4));
}

function startFakeClamd(reply: Buffer | null): Promise<FakeClamd> {
  const received: Array<Buffer> = [];
  server = createServer((socket) => {
    socket.on('data', (chunk) => {
      received.push(chunk);
      if (reply && isCompleteRequest(Buffer.concat(received))) socket.end(reply);
    });
  });
  return new Promise((resolve) => {
    server!.listen(0, '127.0.0.1', () =>
      resolve({
        port: (server!.address() as AddressInfo).port,
        received: () => Buffer.concat(received),
      }),
    );
  });
}

function scannerFor(port: number) {
  return makeClamdScanner({ host: '127.0.0.1', port });
}

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

describe('makeClamdScanner', () => {
  describe('scan', () => {
    it('reports a clean bundle for stream: OK', async () => {
      const clamd = await startFakeClamd(replies.clean);

      const verdict = await scannerFor(clamd.port).scan(Buffer.from('bundle'), new AbortController().signal);

      expect(verdict).toEqual({ infected: false });
    });

    it('reports the signature for stream: <name> FOUND', async () => {
      const clamd = await startFakeClamd(replies.infected);

      const verdict = await scannerFor(clamd.port).scan(Buffer.from('bundle'), new AbortController().signal);

      expect(verdict).toEqual({ infected: true, signature: 'Eicar-Test-Signature' });
    });

    it('sends nINSTREAM, the bundle as one length-prefixed chunk and the zero terminator', async () => {
      const clamd = await startFakeClamd(replies.clean);
      const bundle = Buffer.from('zip bytes');

      await scannerFor(clamd.port).scan(bundle, new AbortController().signal);

      const length = Buffer.alloc(4);
      length.writeUInt32BE(bundle.length);
      expect(clamd.received()).toEqual(
        Buffer.concat([Buffer.from('nINSTREAM\n'), length, bundle, Buffer.alloc(4)]),
      );
    });

    it('rejects when clamd answers the size limit error', async () => {
      const clamd = await startFakeClamd(replies.sizeLimit);

      await expect(
        scannerFor(clamd.port).scan(Buffer.from('bundle'), new AbortController().signal),
      ).rejects.toThrow('INSTREAM size limit exceeded. ERROR');
    });

    it('rejects when the connection is refused', async () => {
      const clamd = await startFakeClamd(replies.clean);
      await new Promise((resolve) => server!.close(resolve));
      server = undefined;

      await expect(
        scannerFor(clamd.port).scan(Buffer.from('bundle'), new AbortController().signal),
      ).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    });

    it('rejects when the signal aborts before clamd answers', async () => {
      const clamd = await startFakeClamd(null);
      const controller = new AbortController();

      const scanning = scannerFor(clamd.port).scan(Buffer.from('bundle'), controller.signal);
      setTimeout(() => controller.abort(), 20);

      await expect(scanning).rejects.toMatchObject({ name: 'AbortError' });
    });
  });

  describe('ping', () => {
    it('resolves when clamd answers PONG', async () => {
      const clamd = await startFakeClamd(replies.pong);

      await expect(scannerFor(clamd.port).ping(new AbortController().signal)).resolves.toBeUndefined();
      expect(clamd.received().toString()).toBe('nPING\n');
    });

    it('rejects on any other answer', async () => {
      const clamd = await startFakeClamd(replies.clean);

      await expect(scannerFor(clamd.port).ping(new AbortController().signal)).rejects.toThrow(
        'clamd: stream: OK',
      );
    });
  });
});
