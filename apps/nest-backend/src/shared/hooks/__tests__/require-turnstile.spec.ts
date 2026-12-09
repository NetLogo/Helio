import { describe, it, expect, vi } from 'vitest';
import { requireTurnstile } from '#src/shared/hooks/require-turnstile.ts';
import { ForbiddenException, ServiceUnavailableException } from '#src/shared/exceptions/index.ts';
import type { FastifyReply, FastifyRequest } from 'fastify';

const reply = {} as FastifyReply;

function makeRequest(headers: Record<string, string> = {}) {
  return { headers, ip: '203.0.113.7' } as unknown as FastifyRequest;
}

function makeTurnstile(verify: (token: string, remoteIp: string | undefined) => Promise<boolean>) {
  return { verify: vi.fn(verify) };
}

describe('requireTurnstile', () => {
  it('resolves when Cloudflare accepts the token, passing the client ip', async () => {
    const turnstile = makeTurnstile(async () => true);

    await expect(
      requireTurnstile(turnstile)(makeRequest({ 'cf-turnstile-response': 'token' }), reply),
    ).resolves.toBeUndefined();
    expect(turnstile.verify).toHaveBeenCalledWith('token', '203.0.113.7');
  });

  it.each<Record<string, string>>([{}, { 'cf-turnstile-response': '' }])(
    'is 403 without asking Cloudflare when the token is missing',
    async (headers) => {
      const turnstile = makeTurnstile(async () => true);

      await expect(requireTurnstile(turnstile)(makeRequest(headers), reply)).rejects.toThrow(
        ForbiddenException,
      );
      expect(turnstile.verify).not.toHaveBeenCalled();
    },
  );

  it('is 403 when Cloudflare rejects the token', async () => {
    const turnstile = makeTurnstile(async () => false);

    await expect(
      requireTurnstile(turnstile)(makeRequest({ 'cf-turnstile-response': 'used' }), reply),
    ).rejects.toThrow(ForbiddenException);
  });

  it('is 503 when the verify call throws', async () => {
    const turnstile = makeTurnstile(async () => {
      throw new Error('turnstile siteverify 502');
    });

    await expect(
      requireTurnstile(turnstile)(makeRequest({ 'cf-turnstile-response': 'token' }), reply),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
