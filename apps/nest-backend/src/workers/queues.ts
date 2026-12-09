import workersConfig, { subscriberQueues, workerQueues } from '#src/config/workers.ts';
import type { FastifyBaseLogger } from 'fastify';
import type { PgBoss, QueueOptions, QueuePolicy } from 'pg-boss';

export type QueueConfig = {
  queueName: string;
  policy?: QueuePolicy;
  options: QueueOptions;
};

type QueueBoss = Pick<
  PgBoss,
  'createQueue' | 'updateQueue' | 'getQueue' | 'getQueueStats' | 'deleteQueue'
>;

const defaultPolicy: QueuePolicy = 'standard';

export class QueuePolicyMismatchError extends Error {
  readonly queueName: string;
  readonly expected: QueuePolicy;
  readonly actual: QueuePolicy | null;

  constructor(queueName: string, expected: QueuePolicy, actual: QueuePolicy | null) {
    super(
      `Queue ${queueName} has policy ${actual} but the config expects ${expected}. Delete the queue to recreate it.`,
    );
    this.name = 'QueuePolicyMismatchError';
    this.queueName = queueName;
    this.expected = expected;
    this.actual = actual;
  }
}

export function getDeadLetterQueueName(queueName: string): string {
  return `${queueName}-dead`;
}

async function isQueueIdle(boss: QueueBoss, queueName: string): Promise<boolean> {
  const { queuedCount, activeCount } = await boss.getQueueStats(queueName);
  return queuedCount + activeCount === 0;
}

async function readQueuePolicy(boss: QueueBoss, queueName: string): Promise<QueuePolicy | null> {
  const queue = await boss.getQueue(queueName);
  return queue?.policy ?? null;
}

async function createQueueWithPolicy(
  boss: QueueBoss,
  log: FastifyBaseLogger,
  queueName: string,
  options: QueueOptions & { policy: QueuePolicy },
): Promise<void> {
  await boss.createQueue(queueName, options);
  const actual = await readQueuePolicy(boss, queueName);
  if (actual === options.policy) return;
  if (actual === null || !(await isQueueIdle(boss, queueName)))
    throw new QueuePolicyMismatchError(queueName, options.policy, actual);

  log.warn(
    { queueName, expected: options.policy, actual },
    'Recreating an idle queue whose policy changed',
  );
  await boss.deleteQueue(queueName);
  await boss.createQueue(queueName, options);
  const recreated = await readQueuePolicy(boss, queueName);
  if (recreated !== options.policy)
    throw new QueuePolicyMismatchError(queueName, options.policy, recreated);
}

// createQueue skips a queue that exists and updateQueue throws on a policy, so the policy is set on create only.
export async function upsertQueueWithDeadLetter(
  boss: QueueBoss,
  log: FastifyBaseLogger,
  queueConfig: QueueConfig,
): Promise<void> {
  const deadLetterOptions = workersConfig.deadLetter;
  const deadLetterQueueName = getDeadLetterQueueName(queueConfig.queueName);
  const queueOptions = { ...queueConfig.options, deadLetter: deadLetterQueueName };
  const policy = queueConfig.policy ?? defaultPolicy;

  await createQueueWithPolicy(boss, log, deadLetterQueueName, {
    ...deadLetterOptions,
    policy: defaultPolicy,
  });
  await createQueueWithPolicy(boss, log, queueConfig.queueName, { ...queueOptions, policy });
  await boss.updateQueue(deadLetterQueueName, deadLetterOptions);
  await boss.updateQueue(queueConfig.queueName, queueOptions);
}

export async function registerQueues(
  boss: QueueBoss & Pick<PgBoss, 'subscribe'>,
  log: FastifyBaseLogger,
): Promise<void> {
  for (const queueConfig of workerQueues) {
    await upsertQueueWithDeadLetter(boss, log, queueConfig);
  }
  for (const queueConfig of subscriberQueues) {
    await upsertQueueWithDeadLetter(boss, log, queueConfig);
    await Promise.all(
      queueConfig.subscribesTo.map(async (eventType) =>
        boss.subscribe(eventType, queueConfig.queueName),
      ),
    );
  }
}
