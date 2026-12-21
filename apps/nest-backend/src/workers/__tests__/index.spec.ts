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
const startSubmissionDeadLetter = vi.fn();
const startPublishVersion = vi.fn();
const startFileReconciler = vi.fn();
const startEmailSender = vi.fn();
const startDownloadStatistics = vi.fn();

vi.mock('#src/workers/download-statistics.ts', () => ({
  startDownloadStatistics: (...args: unknown[]) => startDownloadStatistics(...args),
}));

vi.mock('#src/workers/submission-processor.ts', () => ({
  startSubmissionProcessor: (...args: unknown[]) => startSubmissionProcessor(...args),
}));

vi.mock('#src/workers/submission-dead-letter.ts', () => ({
  startSubmissionDeadLetter: (...args: unknown[]) => startSubmissionDeadLetter(...args),
}));

vi.mock('#src/workers/publish-version.ts', () => ({
  startPublishVersion: (...args: unknown[]) => startPublishVersion(...args),
}));

vi.mock('#src/workers/file-reconciler.ts', () => ({
  startFileReconciler: (...args: unknown[]) => startFileReconciler(...args),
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
    submissionProcessingService: unknown;
    packageService: unknown;
    fileReconcilerService: unknown;
    downloadStatisticsService: unknown;
  };
} {
  const hooks = new Map<string, () => Promise<void>>();
  const cradle = {
    mailService: { tag: 'ms' },
    boss: { tag: 'boss' },
    submissionProcessingService: { tag: 'sps' },
    packageService: { tag: 'ps' },
    fileReconcilerService: { tag: 'frs' },
    downloadStatisticsService: { tag: 'dss' },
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
    expect(startSubmissionDeadLetter).not.toHaveBeenCalled();
    expect(startPublishVersion).not.toHaveBeenCalled();
    expect(startFileReconciler).not.toHaveBeenCalled();
    expect(startEmailSender).not.toHaveBeenCalled();
    expect(startDownloadStatistics).not.toHaveBeenCalled();
  });

  it('starts every worker on the shared boss without owning its lifecycle', async () => {
    const { fastify, hooks, cradle } = makeFastify();
    await startWorkers(fastify);

    expect(startDownloadStatistics).toHaveBeenCalledWith({
      boss: cradle.boss,
      downloadStatisticsService: cradle.downloadStatisticsService,
      logger: fastify.log,
    });
    expect(startSubmissionProcessor).toHaveBeenCalledWith({
      boss: cradle.boss,
      submissionProcessingService: cradle.submissionProcessingService,
      logger: fastify.log,
    });
    expect(startSubmissionDeadLetter).toHaveBeenCalledWith({
      boss: cradle.boss,
      submissionProcessingService: cradle.submissionProcessingService,
      logger: fastify.log,
    });
    expect(startPublishVersion).toHaveBeenCalledWith({
      boss: cradle.boss,
      packageService: cradle.packageService,
      logger: fastify.log,
    });
    expect(startFileReconciler).toHaveBeenCalledWith({
      boss: cradle.boss,
      fileReconcilerService: cradle.fileReconcilerService,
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
