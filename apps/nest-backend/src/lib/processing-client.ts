import { Type } from 'typebox';
import { Value } from 'typebox/value';

const acceptedSchema = Type.Object({ lockfile: Type.String({ minLength: 1 }) });
const rejectedSchema = Type.Object({ result: Type.String() });

type ProcessingOutcome = { ok: true; lockfile: string } | { ok: false; result: string };

export function makeProcessingClient({ serviceUrl }: { serviceUrl: string }) {
  return {
    async process(
      input: { name: string; version: string; package: Buffer },
      signal: AbortSignal,
    ): Promise<ProcessingOutcome> {
      const body = new FormData();
      body.set('name', input.name);
      body.set('version', input.version);
      const archive = new Blob([new Uint8Array(input.package)], { type: 'application/zip' });
      body.set('package', archive, 'package.zip');

      const response = await fetch(`${serviceUrl}/verify`, { method: 'POST', body, signal });
      if (response.status === 200) {
        const data: unknown = await response.json();
        if (!Value.Check(acceptedSchema, data)) throw new Error('Invalid verifier lockfile');
        return { ok: true, lockfile: data.lockfile };
      }
      if (response.status === 422) {
        const data: unknown = await response.json();
        if (!Value.Check(rejectedSchema, data)) throw new Error('Invalid verifier rejection');
        return { ok: false, result: data.result };
      }
      if (response.status === 400) {
        throw new Error('processing service 400: invalid multipart form');
      }
      throw new Error(`processing service ${response.status}`);
    },
  };
}
