import workersConfig, { subscriberQueues, workerQueues } from '#src/config/workers.ts';
import type { PgBoss, QueueOptions, QueuePolicy } from 'pg-boss';

export type QueueConfig = {
  queueName: string;
  policy?: QueuePolicy;
  options: QueueOptions;
};

type QueueBoss = Pick<PgBoss, 'createQueue' | 'updateQueue' | 'getQueue'>;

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

async function assertQueuePolicy(
  boss: QueueBoss,
  queueName: string,
  expected: QueuePolicy,
): Promise<void> {
  const queue = await boss.getQueue(queueName);
  const actual = queue?.policy ?? null;
  if (actual !== expected) throw new QueuePolicyMismatchError(queueName, expected, actual);
}

// createQueue skips a queue that exists and updateQueue throws on a policy, so the policy is set once and verified after.
export async function upsertQueueWithDeadLetter(
  boss: QueueBoss,
  queueConfig: QueueConfig,
): Promise<void> {
  const deadLetterOptions = workersConfig.deadLetter;
  const deadLetterQueueName = getDeadLetterQueueName(queueConfig.queueName);
  const queueOptions = { ...queueConfig.options, deadLetter: deadLetterQueueName };
  const policy = queueConfig.policy ?? defaultPolicy;

  await boss.createQueue(deadLetterQueueName, deadLetterOptions);
  await boss.createQueue(queueConfig.queueName, { ...queueOptions, policy });
  await assertQueuePolicy(boss, deadLetterQueueName, defaultPolicy);
  await assertQueuePolicy(boss, queueConfig.queueName, policy);
  await boss.updateQueue(deadLetterQueueName, deadLetterOptions);
  await boss.updateQueue(queueConfig.queueName, queueOptions);
}

export async function registerQueues(boss: QueueBoss & Pick<PgBoss, 'subscribe'>): Promise<void> {
  for (const queueConfig of workerQueues) {
    await upsertQueueWithDeadLetter(boss, queueConfig);
  }
  for (const queueConfig of subscriberQueues) {
    await upsertQueueWithDeadLetter(boss, queueConfig);
    await Promise.all(
      queueConfig.subscribesTo.map(async (eventType) =>
        boss.subscribe(eventType, queueConfig.queueName),
      ),
    );
  }
}
