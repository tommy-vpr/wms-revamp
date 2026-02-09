import { Queue, Worker, QueueEvents } from "bullmq";
import type { Job } from "bullmq";
import { getRedisConnection } from "./connection.js";
import { QUEUE_CONFIG } from "./names.js";
import type { QueueName } from "./names.js";

// ─── Queue Factory ──────────────────────────────────────────
const queues = new Map<QueueName, Queue>();

export function getQueue(name: QueueName): Queue {
  if (!queues.has(name)) {
    const queue = new Queue(name, {
      connection: getRedisConnection(),
      defaultJobOptions: QUEUE_CONFIG[name].defaultJobOptions,
    });
    queues.set(name, queue);
  }
  return queues.get(name)!;
}

export function getAllQueues(): Map<QueueName, Queue> {
  return queues;
}

// ─── Worker Factory ─────────────────────────────────────────
export function createWorker<T = unknown>(
  name: QueueName,
  processor: (job: Job<T>) => Promise<unknown>,
  options?: { concurrency?: number },
): Worker<T> {
  const worker = new Worker<T>(name, processor, {
    connection: getRedisConnection(),
    concurrency: options?.concurrency ?? 5,
  });

  worker.on("completed", (job) => {
    console.log(`✅ [${name}] Job ${job.id} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`❌ [${name}] Job ${job?.id} failed:`, err.message);
  });

  worker.on("stalled", (jobId) => {
    console.warn(`⚠️ [${name}] Job ${jobId} stalled`);
  });

  return worker;
}

// ─── Queue Events ───────────────────────────────────────────
export function createQueueEvents(name: QueueName): QueueEvents {
  return new QueueEvents(name, {
    connection: getRedisConnection(),
  });
}
