import Fastify, { type FastifyInstance } from 'fastify';
import { TypeBoxValidatorCompiler } from '@fastify/type-provider-typebox';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submissionListQuerySchema } from '#src/modules/submission/submission.schemas.ts';

describe('submissionListQuerySchema', () => {
  let fastify: FastifyInstance;

  beforeEach(async () => {
    fastify = Fastify().setValidatorCompiler(TypeBoxValidatorCompiler);
    fastify.get(
      '/',
      { schema: { querystring: submissionListQuerySchema } },
      async (request) => request.query,
    );
    await fastify.ready();
  });

  afterEach(async () => {
    await fastify.close();
  });

  it('accepts the paging fields and the known filters', async () => {
    const response = await fastify.inject({
      method: 'GET',
      url: '/?limit=2&page=1&status=in_review&authorId=user-1',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ limit: 2, page: 1, status: 'in_review', authorId: 'user-1' });
  });

  it.each(['foo=1', 'bundleHash=abc', 'note=x'])('refuses the unknown key in %s', async (query) => {
    const response = await fastify.inject({ method: 'GET', url: `/?${query}` });

    expect(response.statusCode).toBe(400);
  });

  it.each([
    ['limit=2.5', { limit: 2 }],
    ['page=1.5', { page: 1 }],
    ['limit=10&page=3', { limit: 10, page: 3 }],
  ])('delivers integers for %s', async (query, expected) => {
    const response = await fastify.inject({ method: 'GET', url: `/?${query}` });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(expected);
  });

  it.each(['limit=abc', 'page=abc', 'limit=0', 'limit=101', 'page=-1'])(
    'rejects the out of range or non-numeric value in %s',
    async (query) => {
      const response = await fastify.inject({ method: 'GET', url: `/?${query}` });

      expect(response.statusCode).toBe(400);
    },
  );
});
