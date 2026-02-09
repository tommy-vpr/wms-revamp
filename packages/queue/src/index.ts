// Connection
export { getRedisConnection, disconnectRedis } from "./connection.js";

// Names & config
export { QUEUE_NAMES, QUEUE_CONFIG } from "./names.js";
export type { QueueName } from "./names.js";

// Factories
export { getQueue, createWorker, createQueueEvents } from "./factory.js";

// Enqueue helpers
export {
  enqueueTask,
  enqueueWave,
  enqueueNotification,
  enqueuePicking,
  enqueuePacking,
  enqueueShopifyOrderCreate,
  enqueueShopifyOrderUpdate,
  enqueueShopifyOrderCancel,
  enqueueProductImport,
  enqueueLocationImport,
} from "./enqueue/index.js";

// Cleanup
export { closeQueues } from "./cleanup.js";

// Re-export BullMQ types
export type { Job, Worker, Queue, DefaultJobOptions } from "bullmq";

// Re-export job data types
export type {
  TaskJobData,
  WaveJobData,
  NotificationJobData,
  PickingJobData,
  PackingJobData,
  ShopifyJobData,
} from "@wms/types";
