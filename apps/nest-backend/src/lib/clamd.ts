import { connect } from 'node:net';

type ScanVerdict = { infected: false } | { infected: true; signature: string };

// With the n prefix clamd ends its reply with a newline, not the NUL that the z prefix adds and trim() keeps.
// It answers "stream: OK", "stream: <Signature> FOUND" or "INSTREAM size limit exceeded. ERROR".
const verdictPattern = /^stream: (?:(?<clean>OK)|(?<signature>.+) FOUND)$/;
const chunkLengthBytes = 4;

async function readFirstReplyLine(
  { host, port }: { host: string; port: number },
  request: Array<Buffer | string>,
  signal: AbortSignal,
): Promise<string> {
  return await new Promise((resolve, reject) => {
    const socket = connect({ host, port, signal });
    const reply: Array<Buffer> = [];

    socket.on('error', reject);
    socket.on('data', (chunk) => reply.push(chunk));
    socket.on('end', () => {
      resolve(Buffer.concat(reply).toString().split('\n')[0] ?? '');
    });
    socket.on('connect', () => {
      for (const part of request) socket.write(part);
    });
  });
}

function encodeChunkLength(length: number): Buffer {
  const size = Buffer.alloc(chunkLengthBytes);
  size.writeUInt32BE(length);
  return size;
}

export function makeClamdScanner(address: { host: string; port: number }) {
  return {
    // The bundle goes in one chunk, so clamd's StreamMaxLength must be at least the upload cap or it answers ERROR.
    async scan(bundle: Buffer, signal: AbortSignal): Promise<ScanVerdict> {
      const line = await readFirstReplyLine(
        address,
        ['nINSTREAM\n', encodeChunkLength(bundle.length), bundle, Buffer.alloc(chunkLengthBytes)],
        signal,
      );
      const groups = verdictPattern.exec(line)?.groups;
      if (groups?.['clean']) return { infected: false };
      const signature = groups?.['signature'];
      if (signature) return { infected: true, signature };
      throw new Error(`clamd: ${line}`);
    },

    async ping(signal: AbortSignal): Promise<void> {
      const line = await readFirstReplyLine(address, ['nPING\n'], signal);
      if (line !== 'PONG') throw new Error(`clamd: ${line}`);
    },
  };
}
