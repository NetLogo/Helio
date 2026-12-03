import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';

const envState = { enabled: true };

vi.mock('#src/config/env.ts', () => ({
  default: {
    product: { website: 'https://example.test' },
    workers: {
      get enabled() {
        return envState.enabled;
      },
    },
  },
}));

const startSubmissionProcessor = vi.fn();
const startEmailSender = vi.fn();

vi.mock('#src/workers/submission-processor.ts', () => ({
  startSubmissionProcessor: (...args: unknown[]) => startSubmissionProcessor(...args),
}));

vi.mock('#src/workers/email-sender.ts', () => ({
  startEmailSender: (...args: unknown[]) => startEmailSender(...args),
}));

import { startWorkers } from '#src/workers/index.ts';

function makeFastify(): {
  fastify: FastifyInstance;
  hooks: Map<string, () => Promise<void>>;
  cradle: {
    mailService: unknown;
    boss: unknown;
  };
} {
  const hooks = new Map<string, () => Promise<void>>();
  const cradle = {
    mailService: { tag: 'ms' },
    boss: { tag: 'boss' },
  };
  const fastify = {
    log: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
    diContainer: { cradle },
    addHook: (name: string, fn: () => Promise<void>) => hooks.set(name, fn),
  } as unknown as FastifyInstance;
  return { fastify, hooks, cradle };
}

describe('startWorkers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envState.enabled = true;
  });

  it('skips startup when WORKERS_ENABLED is false', async () => {
    envState.enabled = false;
    const { fastify } = makeFastify();

    await startWorkers(fastify);

    expect(startSubmissionProcessor).not.toHaveBeenCalled();
    expect(startEmailSender).not.toHaveBeenCalled();
  });

  it('starts every worker on the shared boss without owning its lifecycle', async () => {
    const { fastify, hooks, cradle } = makeFastify();
    await startWorkers(fastify);

    expect(startSubmissionProcessor).toHaveBeenCalledWith({
      boss: cradle.boss,
      logger: fastify.log,
    });
    expect(startEmailSender).toHaveBeenCalledWith({
      boss: cradle.boss,
      mailService: cradle.mailService,
      logger: fastify.log,
    });

    expect(hooks.has('onClose')).toBe(false);
  });
});
