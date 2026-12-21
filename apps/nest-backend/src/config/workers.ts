import { DAY_S, HOUR_MS } from '#src/shared/utils/consts.ts';

type SubscriberQueueConfig = {
  queueName: string;
  subscribesTo: ReadonlyArray<string>;
  options: Record<string, number | boolean>;
};

const workersConfig = {
  schema: 'pgboss',
  apiPoolSize: 2,
  deadLetter: {
    retentionSeconds: 30 * DAY_S,
    deleteAfterSeconds: 30 * DAY_S,
    retryLimit: 5,
    retryDelay: 60,
    retryBackoff: true,
  },
  sendEmail: {
    queueName: 'send-email',
    options: {
      retryLimit: 8,
      retryDelay: 60,
      retryBackoff: true,
      retryDelayMax: 2 * 60 * 60,
      expireInSeconds: 2 * 60,
      deleteAfterSeconds: 30 * DAY_S,
    },
    work: {
      localConcurrency: 4,
    },
  },
  processSubmission: {
    queueName: 'process-submission',
    // pg-boss enforces singletonKey only under a policy that uses it
    policy: 'stately',
    options: {
      retryLimit: 5,
      retryDelay: 60,
      retryBackoff: true,
      retryDelayMax: 60 * 60,
      expireInSeconds: 10 * 60,
    },
    work: {
      localConcurrency: 2,
    },
  },
  publishVersion: {
    queueName: 'publish-version',
    policy: 'stately',
    options: {
      retryLimit: 5,
      retryDelay: 30,
      retryBackoff: true,
      retryDelayMax: 10 * 60,
      expireInSeconds: 5 * 60,
    },
    work: {
      localConcurrency: 2,
    },
  },
  downloadStatistics: {
    queueName: 'download-statistics',
    policy: 'singleton',
    cronExpression: '0 1 * * *',
    options: {
      retryLimit: 3,
      retryDelay: 10 * 60,
      expireInSeconds: 30 * 60,
    },
  },
  fileReconciler: {
    queueName: 'file-reconciler',
    cronExpression: '30 3 * * *',
    graceMs: 6 * HOUR_MS,
    options: {
      retryLimit: 2,
      retryDelay: 10 * 60,
      expireInSeconds: 30 * 60,
      deleteAfterSeconds: 7 * DAY_S,
    },
  },
} as const;

export const subscriberQueues: ReadonlyArray<SubscriberQueueConfig> = [];

export const workerQueues = [
  workersConfig.sendEmail,
  workersConfig.processSubmission,
  workersConfig.publishVersion,
  workersConfig.fileReconciler,
  workersConfig.downloadStatistics,
];

export default workersConfig;
