import { DAY_S } from '#src/shared/utils/consts.ts';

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
} as const;

export const subscriberQueues: ReadonlyArray<SubscriberQueueConfig> = [];

export const workerQueues = [
  workersConfig.sendEmail,
  workersConfig.processSubmission,
  workersConfig.publishVersion,
];

export default workersConfig;
