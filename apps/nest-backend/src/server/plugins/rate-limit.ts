import { TooManyRequestsException } from '#src/shared/exceptions/exceptions.ts';
import RateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

async function rateLimitPlugin(fastify: FastifyInstance) {
  await fastify.register(RateLimit, {
    max: (request) => (request.user ? 2500 : 1200),
    timeWindow: '10 seconds',
    keyGenerator: (request) => request.user?.id ?? request.ip,
    errorResponseBuilder: (_, context) => {
      return new TooManyRequestsException(
        `Rate limit exceeded, retry after ${Math.round(context.ttl / 1000)} seconds`,
      );
    },
  });
}

export default fp(rateLimitPlugin, {
  name: 'rateLimit',
  dependencies: ['auth'],
});
