import { describe, it, expect, vi } from 'vitest';
import type { PgBoss } from 'pg-boss';
import workersConfig, { subscriberQueues, workerQueues } from '#src/config/workers.ts';
import {
  getDeadLetterQueueName,
  registerQueues,
  upsertQueueWithDeadLetter,
} from '#src/workers/queues.ts';

function makeBoss() {
  const stub = {
    createQueue: vi.fn().mockResolvedValue(undefined),
    updateQueue: vi.fn().mockResolvedValue(undefined),
    subscribe: vi.fn().mockResolvedValue(undefined),
  };
  return { boss: stub as unknown as PgBoss, stub };
}

const queueConfig = workersConfig.sendEmail;
const queueOptions = {
  ...queueConfig.options,
  deadLetter: getDeadLetterQueueName(queueConfig.queueName),
};

describe('upsertQueueWithDeadLetter', () => {
  it('creates the dead-letter queue before the queue that points at it', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, queueConfig);

    expect(stub.createQueue.mock.calls).toEqual([
      ['send-email-dead', workersConfig.deadLetter],
      ['send-email', queueOptions],
    ]);
  });

  it('updates both queues so config edits reach queues that already exist', async () => {
    const { boss, stub } = makeBoss();

    await upsertQueueWithDeadLetter(boss, queueConfig);

    expect(stub.updateQueue).toHaveBeenCalledWith(
      'send-email-dead',
      workersConfig.deadLetter,
    );
    expect(stub.updateQueue).toHaveBeenCalledWith('send-email', queueOptions);
  });
});

describe('registerQueues', () => {
  it('creates every queue in the workers config with its dead letter', async () => {
    const { boss, stub } = makeBoss();
    const {
      schema: _schema,
      apiPoolSize: _apiPoolSize,
      deadLetter: _deadLetter,
      ...configuredQueues
    } = workersConfig;

    await registerQueues(boss);

    for (const { queueName, options } of Object.values(configuredQueues)) {
      expect(stub.createQueue).toHaveBeenCalledWith(queueName, {
        ...options,
        deadLetter: getDeadLetterQueueName(queueName),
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
