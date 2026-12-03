import { userResponseDtoSchema } from '#src/modules/user/dtos/user.response.dto.ts';
import { requireAuth } from '#src/shared/hooks/require-auth.ts';
import type { FastifyInstance } from 'fastify';

export default async function userRoutes(fastify: FastifyInstance) {
  const { userService, userMapper } = fastify.diContainer.cradle;

  fastify.get(
    '/v1/users/whoami',
    {
      schema: {
        response: { 200: userResponseDtoSchema },
        tags: ['User'],
        description: 'Get the currently authenticated user.',
      },
      preHandler: [requireAuth],
    },
    async (request) => {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const user = await userService.findById(request.user!.id);
      return userMapper.toResponse(user);
    },
  );
}
