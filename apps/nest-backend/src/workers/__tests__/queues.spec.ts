import { describe, it, expect, vi } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss, QueuePolicy } from 'pg-boss';
import workersConfig, { subscriberQueues, workerQueues } from '#src/config/workers.ts';
import {
  getDeadLetterQueueName,
  QueuePolicyMismatchError,
  registerQueues,
  upsertQueueWithDeadLetter,
} from '#src/workers/queues.ts';

function makeBoss(storedPolicies: Record<string, QueuePolicy> = {}, liveJobs = 0) {
  const created = new Map<string, QueuePolicy>();
  const stub = {
    createQueue: vi.fn(async (name: string, options?: { policy?: QueuePolicy }) => {
      if (!created.has(name))
        created.set(name, storedPolicies[name] ?? options?.policy ?? 'standard');
    }),
    updateQueue: vi.fn().mockResolvedValue(undefined),
    getQueue: vi.fn(async (name: string) =>
      created.has(name) ? { name, policy: created.get(name) } : null,
    ),
    getQueueStats: vi.fn(async (name: string) => ({
      name,
      queuedCount: liveJobs,
      activeCount: 0,
    })),
    deleteQueue: vi.fn(async (name: string) => {
      created.delete(name);
      delete storedPolicies[name];
    }),
    subscribe: vi.fn().mockResolvedValue(undefined),
  };
  return { boss: stub as unknown as PgBoss, stub };
}

const log = { warn: vi.fn() } as unknown as FastifyBaseLogger;

const queueConfig = workersConfig.sendEmail;
const queueOptions = {
  ...queueConfig.options,
  deadLetter: getDeadLetterQueueName(queueConfig.queueName),
};

const statelyConfig = workersConfig.processSubmission;
const statelyOptions = {
  ...statelyConfig.options,
  deadLetter: getDeadLetterQueueName(statelyConfig.queueName),
};

describe('upsertQueueWithDeadLetter', () => {
  it('creates the dead-letter queue before the queue that points at it', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, log, queueConfig);

    expect(stub.createQueue.mock.calls).toEqual([
      ['send-email-dead', { ...workersConfig.deadLetter, policy: 'standard' }],
      ['send-email', { ...queueOptions, policy: 'standard' }],
    ]);
  });

  it('updates both queues so config edits reach queues that already exist', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, log, queueConfig);

    expect(stub.updateQueue).toHaveBeenCalledWith('send-email-dead', workersConfig.deadLetter);
    expect(stub.updateQueue).toHaveBeenCalledWith('send-email', queueOptions);
  });

  it('sends the policy to createQueue only, since pg-boss throws when updateQueue gets one', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, log, statelyConfig);

    expect(stub.createQueue).toHaveBeenCalledWith('process-submission', {
      ...statelyOptions,
      policy: 'stately',
    });
    expect(stub.updateQueue).toHaveBeenCalledWith('process-submission', statelyOptions);
    for (const [, options] of stub.updateQueue.mock.calls)
      expect(options).not.toHaveProperty('policy');
  });

  it('recreates an existing queue with another policy when it holds no queued or active job', async () => {
    const { boss, stub } = makeBoss({ 'process-submission': 'standard' });

    await upsertQueueWithDeadLetter(boss, log, statelyConfig);

    expect(stub.getQueueStats).toHaveBeenCalledWith('process-submission');
    expect(stub.deleteQueue).toHaveBeenCalledWith('process-submission');
    expect(await stub.getQueue('process-submission')).toEqual({
      name: 'process-submission',
      policy: 'stately',
    });
    expect(log.warn).toHaveBeenCalledWith(
      { queueName: 'process-submission', expected: 'stately', actual: 'standard' },
      expect.any(String),
    );
    expect(stub.updateQueue).toHaveBeenCalledWith('process-submission', statelyOptions);
  });

  it('fails with a named error when an existing queue has another policy and holds jobs', async () => {
    const { boss, stub } = makeBoss({ 'process-submission': 'standard' }, 1);

    const result = upsertQueueWithDeadLetter(boss, log, statelyConfig);

    await expect(result).rejects.toBeInstanceOf(QueuePolicyMismatchError);
    await expect(result).rejects.toMatchObject({
      queueName: 'process-submission',
      expected: 'stately',
      actual: 'standard',
    });
    expect(stub.deleteQueue).not.toHaveBeenCalled();
    expect(stub.updateQueue).not.toHaveBeenCalled();
  });

  it('fails with a named error when the recreated queue still has another policy', async () => {
    const { boss, stub } = makeBoss({ 'process-submission': 'standard' });
    stub.deleteQueue.mockResolvedValue(undefined);

    await expect(upsertQueueWithDeadLetter(boss, log, statelyConfig)).rejects.toMatchObject({
      queueName: 'process-submission',
      actual: 'standard',
    });
    expect(stub.updateQueue).not.toHaveBeenCalled();
  });

  it('fails with a named error when the queue is missing after create', async () => {
    const { boss, stub } = makeBoss();
    stub.getQueue.mockResolvedValue(null);

    await expect(upsertQueueWithDeadLetter(boss, log, queueConfig)).rejects.toMatchObject({
      queueName: 'send-email-dead',
      actual: null,
    });
  });
});

describe('registerQueues', () => {
  it('creates every queue in the workers config with its dead letter and policy', async () => {
    const { boss, stub } = makeBoss();
    const {
      schema: _schema,
      apiPoolSize: _apiPoolSize,
      deadLetter: _deadLetter,
      ...configuredQueues
    } = workersConfig;

    await registerQueues(boss, log);

    for (const queue of Object.values(configuredQueues)) {
      expect(stub.createQueue).toHaveBeenCalledWith(queue.queueName, {
        ...queue.options,
        deadLetter: getDeadLetterQueueName(queue.queueName),
        policy: 'policy' in queue ? queue.policy : 'standard',
      });
    }
    expect(workerQueues.length + subscriberQueues.length).toBe(
      Object.keys(configuredQueues).length,
    );
  });

  it('subscribes nothing while no subscriber queue is configured', async () => {
    const { boss, stub } = makeBoss();

    await registerQueues(boss, log);

    expect(subscriberQueues).toEqual([]);
    expect(stub.subscribe).not.toHaveBeenCalled();
  });
});
