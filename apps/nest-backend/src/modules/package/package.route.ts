import { requireAuth } from '#src/shared/hooks/require-auth.ts';
import { requireRole } from '#src/shared/hooks/require-role.ts';
import type { FastifyInstance } from 'fastify';
import { Type } from 'typebox';
import {
  packageListQuerySchema,
  packageNameParamsSchema,
  packageVersionParamsSchema,
  publishableQuerySchema,
  resolveBodySchema,
} from '#src/modules/package/package.schemas.ts';
import {
  packageDetailResponseDtoSchema,
  packageVersionResponseDtoSchema,
  publishableResponseDtoSchema,
  resolveResponseDtoSchema,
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
        description: 'List published packages by latest release (default) or popularity.',
      },
    },
    async (request) => {
      const result = await packageService.list(request.query);
      return { ...result, data: result.data.map((item) => packageMapper.toListItemResponse(item)) };
    },
  );

  routes.get(
    '/v1/me/publishable/:name',
    {
      schema: {
        params: packageNameParamsSchema,
        querystring: publishableQuerySchema,
        response: { 200: publishableResponseDtoSchema },
        tags: ['Package'],
        description:
          'Check whether the current user can publish under a package name, and optionally whether a version of it is still free.',
      },
      preHandler: [requireAuth],
    },
    async (request) => {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const viewerId = request.user!.id;
      return packageService.checkPublishable(viewerId, request.params.name, request.query.version);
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
    async (request) =>
      packageMapper.toDetailResponse(await packageService.findByName(request.params.name)),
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
    '/v1/resolve',
    {
      schema: {
        body: resolveBodySchema,
        response: { 200: resolveResponseDtoSchema },
        tags: ['Package'],
        description:
          'Resolve package specs to published versions for the NetLogo desktop client. A spec without a version resolves to the latest published version. No sign in required.',
      },
    },
    async (request) => ({ results: await packageService.resolve(request.body.specs) }),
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
