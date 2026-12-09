import { requireAuth } from '#src/shared/hooks/require-auth.ts';
import { requireRole } from '#src/shared/hooks/require-role.ts';
import type { FastifyInstance } from 'fastify';
import { Type } from 'typebox';
import {
  packageAvailabilityQuerySchema,
  packageListQuerySchema,
  packageNameParamsSchema,
  packageVersionParamsSchema,
} from '#src/modules/package/package.schemas.ts';
import {
  packageAvailabilityResponseDtoSchema,
  packageDetailResponseDtoSchema,
  packageVersionResponseDtoSchema,
} from '#src/modules/package/dtos/package.response.dto.ts';
import { packagePaginatedResponseSchema } from '#src/modules/package/dtos/package.paginated.response.dto.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';

export default async function packageRoutes(fastify: FastifyInstance) {
  const { packageService, packageMapper } = fastify.diContainer.cradle;
  const routes = fastify.withTypeProvider<TypeBoxTypeProvider>();

  routes.get(
    '/v1/packages',
    {
      schema: {
        querystring: packageListQuerySchema,
        response: { 200: packagePaginatedResponseSchema },
        tags: ['Package'],
        description: 'List published packages, newest first.',
      },
    },
    async (request) => {
      // request.query carries no explicit undefined: paginatedQueryBase spreads it over its defaults.
      const result = await packageService.list(request.query);
      return { ...result, data: result.data.map((item) => packageMapper.toListItemResponse(item)) };
    },
  );

  routes.get(
    '/v1/packages/availability',
    {
      schema: {
        querystring: packageAvailabilityQuerySchema,
        response: { 200: packageAvailabilityResponseDtoSchema },
        tags: ['Package'],
        description: 'Check whether a package name, and optionally a version, is free for the current user.',
      },
      preHandler: [requireAuth],
    },
    async (request) => {
      const { name, version } = request.query;
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      return packageService.checkAvailability(request.user!.id, name, version);
    },
  );

  routes.get(
    '/v1/packages/:name',
    {
      schema: {
        params: packageNameParamsSchema,
        response: { 200: packageDetailResponseDtoSchema },
        tags: ['Package'],
        description: 'Get a published package with its latest version.',
      },
    },
    async (request) => packageMapper.toDetailResponse(await packageService.findByName(request.params.name)),
  );

  routes.get(
    '/v1/packages/:name/versions/:version',
    {
      schema: {
        params: packageVersionParamsSchema,
        response: { 200: packageVersionResponseDtoSchema },
        tags: ['Package'],
        description: 'Get one published version with its bundle and lockfile URLs.',
      },
    },
    async (request) => {
      const { name, version } = request.params;
      return packageMapper.toVersionResponse(await packageService.findVersion(name, version));
    },
  );

  routes.post(
    '/v1/packages/:name/versions/:version/unpublish',
    {
      schema: {
        params: packageVersionParamsSchema,
        response: { 204: Type.Null() },
        tags: ['Package'],
        description: 'Unpublish a published version. Moderators and admins only.',
      },
      preHandler: [requireAuth, requireRole('moderator', 'admin')],
    },
    async (request, reply) => {
      const { name, version } = request.params;
      await packageService.unpublish(name, version);
      return reply.code(204).send(null);
    },
  );
}
