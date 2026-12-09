import { describe, it, expect, vi } from 'vitest';
import type { PgBoss, QueuePolicy } from 'pg-boss';
import workersConfig, { subscriberQueues, workerQueues } from '#src/config/workers.ts';
import {
  getDeadLetterQueueName,
  QueuePolicyMismatchError,
  registerQueues,
  upsertQueueWithDeadLetter,
} from '#src/workers/queues.ts';

function makeBoss(storedPolicies: Record<string, QueuePolicy> = {}) {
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
    subscribe: vi.fn().mockResolvedValue(undefined),
  };
  return { boss: stub as unknown as PgBoss, stub };
}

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

    await upsertQueueWithDeadLetter(boss, queueConfig);

    expect(stub.createQueue.mock.calls).toEqual([
      ['send-email-dead', workersConfig.deadLetter],
      ['send-email', { ...queueOptions, policy: 'standard' }],
    ]);
  });

  it('updates both queues so config edits reach queues that already exist', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, queueConfig);

    expect(stub.updateQueue).toHaveBeenCalledWith('send-email-dead', workersConfig.deadLetter);
    expect(stub.updateQueue).toHaveBeenCalledWith('send-email', queueOptions);
  });

  it('sends the policy to createQueue only, since pg-boss throws when updateQueue gets one', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, statelyConfig);

    expect(stub.createQueue).toHaveBeenCalledWith('process-submission', {
      ...statelyOptions,
      policy: 'stately',
    });
    expect(stub.updateQueue).toHaveBeenCalledWith('process-submission', statelyOptions);
    for (const [, options] of stub.updateQueue.mock.calls)
      expect(options).not.toHaveProperty('policy');
  });

  it('fails with a named error when an existing queue has another policy', async () => {
    const { boss, stub } = makeBoss({ 'process-submission': 'standard' });

    const result = upsertQueueWithDeadLetter(boss, statelyConfig);

    await expect(result).rejects.toBeInstanceOf(QueuePolicyMismatchError);
    await expect(result).rejects.toMatchObject({
      queueName: 'process-submission',
      expected: 'stately',
      actual: 'standard',
    });
    expect(stub.updateQueue).not.toHaveBeenCalled();
  });

  it('fails with a named error when the queue is missing after create', async () => {
    const { boss, stub } = makeBoss();
    stub.getQueue.mockResolvedValue(null);

    await expect(upsertQueueWithDeadLetter(boss, queueConfig)).rejects.toMatchObject({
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

    await registerQueues(boss);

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

    await registerQueues(boss);

    expect(subscriberQueues).toEqual([]);
    expect(stub.subscribe).not.toHaveBeenCalled();
  });
});
