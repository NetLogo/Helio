import { ForbiddenException, ServiceUnavailableException } from '#src/shared/exceptions/index.ts';
import type { FastifyReply, FastifyRequest } from 'fastify';

export const TURNSTILE_TOKEN_HEADER = 'cf-turnstile-response';

export function requireTurnstile(
  turnstile: Dependencies['turnstile'],
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const token = request.headers[TURNSTILE_TOKEN_HEADER];
    if (typeof token !== 'string' || token === '') {
      throw new ForbiddenException('Turnstile token required');
    }
    // A failed siteverify call is our outage, not a bot: 503 tells the user to retry instead of blaming them.
    const verified = await turnstile.verify(token, request.ip).catch((error: unknown) => {
      throw new ServiceUnavailableException(
        'Turnstile verification unavailable',
        error instanceof Error ? error : undefined,
      );
    });
    if (!verified) {
      throw new ForbiddenException('Turnstile check failed');
    }
  };
}
