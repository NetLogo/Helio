import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { makeProcessingClient } from '#src/lib/processing-client.ts';

const serviceUrl = 'http://127.0.0.1:8000';
const client = makeProcessingClient({ serviceUrl });
const name = 'csv-tools';
const version = '1.2.0';

describe('package verifier', () => {
  it('reports a healthy service', async ({ signal }) => {
    const response = await fetch(`${serviceUrl}/health`, { signal });
    expect(response.status).toBe(200);
  });

  it('returns 400 for a multipart request missing the package', async ({ signal }) => {
    const body = new FormData();
    body.set('name', name);
    body.set('version', version);

    const response = await fetch(`${serviceUrl}/verify`, { method: 'POST', body, signal });
    expect(response.status).toBe(400);
  });

  it('rejects a ZIP missing package.yaml', async ({ signal }) => {
    const archive = await readFile(
      new URL('../../../prisma/seed/files/csv-tools-1.2.0.zip', import.meta.url),
    );
    const outcome = await client.process({ name, version, package: archive }, signal);

    expect(outcome).toEqual({
      ok: false,
      result: 'Package does not contain a configuration file (package.yaml).',
    });
  });
});
