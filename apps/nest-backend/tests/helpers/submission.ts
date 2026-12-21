import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import assert from 'node:assert/strict';
import { waitFor } from './server.ts';
import type {
  SubmissionDetailResponseDto,
  SubmissionResponseDto,
} from '#src/modules/submission/dtos/submission.response.dto.ts';

export const BUNDLE = readFileSync('prisma/seed/files/csv-tools-1.2.0.zip');

type UploadOptions = {
  version?: string;
  bundle?: Buffer;
  token?: string;
  metadata?: Record<string, unknown>;
};

export async function uploadSubmission(
  app: FastifyInstance,
  cookie: string,
  name: string,
  { version = '1.0.0', bundle = BUNDLE, token = 'valid', metadata }: UploadOptions = {},
) {
  const body = new FormData();
  body.set(
    'metadata',
    JSON.stringify({
      name,
      version,
      displayName: name,
      shortDescription: 'Read CSV',
      longDescription: 'Read CSV files in a model.',
      contributors: [],
      license: 'MIT',
      ...metadata,
    }),
  );
  body.set('file', new Blob([new Uint8Array(bundle)], { type: 'application/zip' }), name + '.zip');
  const form = new Response(body);
  return app.inject({
    method: 'POST',
    url: '/api/v1/submissions',
    headers: {
      cookie,
      'content-type': form.headers.get('content-type') ?? '',
      ...(token && { 'cf-turnstile-response': token }),
    },
    payload: Buffer.from(await form.arrayBuffer()),
  });
}

export async function submit(
  app: FastifyInstance,
  cookie: string,
  name: string,
  options?: UploadOptions,
) {
  const response = await uploadSubmission(app, cookie, name, options);
  assert.equal(response.statusCode, 201);
  return response.json<SubmissionResponseDto>().id;
}

export async function readSubmission(app: FastifyInstance, cookie: string, id: string) {
  const response = await app.inject({ url: '/api/v1/submissions/' + id, headers: { cookie } });
  assert.equal(response.statusCode, 200);
  return response.json<SubmissionDetailResponseDto>();
}

export async function waitForStatus(
  app: FastifyInstance,
  cookie: string,
  id: string,
  status: SubmissionResponseDto['status'],
) {
  await waitFor(async () => (await readSubmission(app, cookie, id)).status === status);
  return readSubmission(app, cookie, id);
}

export async function decide(
  app: FastifyInstance,
  cookie: string,
  id: string,
  action: 'approve' | 'reject' | 'cancel',
) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/submissions/${id}/${action}`,
    headers: { cookie },
    payload: { note: 'Reviewed by moderator' },
  });
}
