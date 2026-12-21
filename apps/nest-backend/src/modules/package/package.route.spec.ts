import { fastifyAwilixPlugin } from '@fastify/awilix';
import Swagger from '@fastify/swagger';
import { asValue, createContainer } from 'awilix';
import Fastify, { type FastifyInstance } from 'fastify';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import rules from '#src/config/rules.ts';
import type { Resolution } from '#src/modules/package/domain/package.types.ts';
import packageMapper from '#src/modules/package/package.mapper.ts';
import packageRoutes from '#src/modules/package/package.route.ts';
import errorHandlerPlugin from '#src/server/plugins/error-handler.ts';
import { mockPort, type MockedPort } from '#src/shared/test/mock-port.ts';
import { addIdFormat } from '#src/shared/utils/validator.util.ts';

let fastify: FastifyInstance;
let packageService: MockedPort<Dependencies['packageService']>;

beforeEach(async () => {
  packageService = mockPort<Dependencies['packageService']>();
  const container = createContainer<Dependencies>();
  container.register({
    packageService: asValue(packageService),
    packageMapper: asValue(packageMapper()),
  });
  fastify = Fastify({
    ajv: { customOptions: { keywords: ['example'] }, onCreate: addIdFormat },
  });
  await fastify.register(Swagger, { openapi: { openapi: '3.1.0' } });
  await fastify.register(errorHandlerPlugin);
  await fastify.register(fastifyAwilixPlugin, { container, disposeOnClose: false });
  await fastify.register(packageRoutes);
});

afterEach(async () => {
  await fastify.close();
});

it('rejects unknown package sort options', async () => {
  const response = await fastify.inject('/v1/packages?sort=other');
  expect(response.statusCode).toBe(400);
  expect(packageService.list).not.toHaveBeenCalled();
});

async function postResolve(payload: unknown) {
  return fastify.inject({ method: 'POST', url: '/v1/resolve', payload: payload as object });
}

describe('POST /v1/resolve', () => {
  it('documents the result variants by publication status', async () => {
    await fastify.ready();
    const response = fastify.swagger().paths?.['/v1/resolve']?.post?.responses?.[200];
    expect(response).toHaveProperty(
      ['content', 'application/json', 'schema', 'properties', 'results', 'items', 'anyOf'],
      [
        expect.objectContaining({
          title: 'Published package',
          required: expect.arrayContaining(['status', 'resolved']),
          properties: expect.objectContaining({
            status: expect.objectContaining({
              description: 'resolved holds the version to install',
            }),
          }),
        }),
        expect.objectContaining({
          title: 'Unpublished or unknown package',
          required: expect.arrayContaining(['status']),
          properties: expect.objectContaining({
            status: expect.objectContaining({
              'x-enumDescriptions': {
                unpublished: 'The package exists, but no published version matches the spec.',
                unknown: 'No package has this name.',
              },
            }),
          }),
        }),
      ],
    );
  });

  it('answers 200 with one result per spec, in request order', async () => {
    const results: Array<Resolution> = [
      { name: 'nothing', version: null, status: 'unknown' },
      {
        name: 'gis-tools',
        version: null,
        status: 'published',
        resolved: {
          version: '2.0.0',
          bundleUrl: 'https://public.test/bundle',
          lockfileUrl: 'https://public.test/lockfile',
        },
      },
      { name: 'gis-tools', version: '9.0.0', status: 'unpublished' },
    ];
    packageService.resolve.mockResolvedValue(results);
    const specs = [
      { name: 'nothing' },
      { name: 'gis-tools' },
      { name: 'gis-tools', version: '9.0.0' },
    ];

    const response = await postResolve({ specs });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ results });
    expect(packageService.resolve).toHaveBeenCalledWith(specs);
  });

  it('accepts exactly the configured number of specs', async () => {
    packageService.resolve.mockResolvedValue([]);
    const specs = Array.from({ length: rules.limits.resolve.maxSpecs }, (_, index) => ({
      name: `package-${index}`,
    }));

    const response = await postResolve({ specs });

    expect(response.statusCode).toBe(200);
  });

  it.each([
    ['no specs field', {}],
    ['specs that are not an array', { specs: 'gis-tools' }],
    ['a spec without a name', { specs: [{ version: '1.0.0' }] }],
    ['an empty name', { specs: [{ name: '' }] }],
    ['an empty version', { specs: [{ name: 'gis-tools', version: '' }] }],
  ])('refuses %s as a validation error', async (_, payload) => {
    const response = await postResolve(payload);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ message: 'Validation error' });
    expect(packageService.resolve).not.toHaveBeenCalled();
  });

  it('refuses more specs than the configured cap as a validation error', async () => {
    const specs = Array.from({ length: rules.limits.resolve.maxSpecs + 1 }, (_, index) => ({
      name: `package-${index}`,
    }));

    const response = await postResolve({ specs });

    expect(response.statusCode).toBe(400);
    expect(packageService.resolve).not.toHaveBeenCalled();
  });
});

describe('GET /v1/me/publishable/:name', () => {
  it('documents name ownership separately from version availability', async () => {
    await fastify.ready();
    const response = fastify.swagger().paths?.['/v1/me/publishable/{name}']?.get?.responses?.[200];
    expect(response).toMatchObject({
      content: {
        'application/json': {
          schema: {
            properties: {
              name: { 'x-enumDescriptions': { taken: 'Another user owns this package name.' } },
              version: {
                'x-enumDescriptions': {
                  taken: 'This version has already been used, even if it was later unpublished.',
                },
              },
            },
          },
        },
      },
    });
  });

  it.each(['1', '01.2.0', '1.0.0-beta', '1.0.0+build.5', '1.0.0.1', '', ' 1.0'])(
    'refuses the version %j as a validation error',
    async (version) => {
      const response = await fastify.inject({
        method: 'GET',
        url: '/v1/me/publishable/gis-tools',
        query: { version },
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ message: 'Validation error' });
      expect(packageService.checkPublishable).not.toHaveBeenCalled();
    },
  );
});
