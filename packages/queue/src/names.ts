import type { DefaultJobOptions } from "bullmq";

export const QUEUE_NAMES = {
  TASKS: "tasks",
  NOTIFICATIONS: "notifications",
  WAVES: "waves",
  SHOPIFY: "shopify",
  SCHEDULED: "scheduled",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

// ─── Per-Queue Config ───────────────────────────────────────
const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 50 },
  attempts: 3,
  backoff: { type: "exponential", delay: 1000 },
};

export const QUEUE_CONFIG: Record<
  QueueName,
  { defaultJobOptions: DefaultJobOptions }
> = {
  [QUEUE_NAMES.TASKS]: {
    defaultJobOptions: { ...DEFAULT_JOB_OPTIONS },
  },
  [QUEUE_NAMES.NOTIFICATIONS]: {
    defaultJobOptions: {
      ...DEFAULT_JOB_OPTIONS,
      attempts: 2,
      removeOnComplete: { count: 200 },
    },
  },
  [QUEUE_NAMES.WAVES]: {
    defaultJobOptions: {
      ...DEFAULT_JOB_OPTIONS,
      attempts: 2,
      backoff: { type: "exponential", delay: 3000 },
    },
  },
  [QUEUE_NAMES.SHOPIFY]: {
    defaultJobOptions: {
      ...DEFAULT_JOB_OPTIONS,
      attempts: 5,
      backoff: { type: "exponential", delay: 2000 },
    },
  },
  [QUEUE_NAMES.SCHEDULED]: {
    defaultJobOptions: { ...DEFAULT_JOB_OPTIONS },
  },
};
