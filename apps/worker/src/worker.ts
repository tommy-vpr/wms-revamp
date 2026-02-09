import { config } from "dotenv";
import path from "node:path";
config({ path: path.resolve(import.meta.dirname, "../../../.env") });

import { createWorker, QUEUE_NAMES, closeQueues } from "@wms/queue";
import { subscribe, CHANNELS, closePubSub } from "@wms/pubsub";
import { processTask } from "./processors/task.processor.js";
import { processNotification } from "./processors/notification.processor.js";
import { processOrderFulfillment } from "./processors/order.processor.js";
import { processWave } from "./processors/wave.processor.js";
import { processShopifyWebhook } from "./processors/shopify.processor.js";
import { processImport } from "./processors/import.processor.js";

async function main() {
  console.log("🚀 Starting worker...\n");

  const taskWorker = createWorker(
    QUEUE_NAMES.TASKS,
    async (job: any) => {
      // Check these FIRST — before the default task processor
      if (
        job.data.type === "product-import" ||
        job.data.type === "location-import" ||
        job.data.type === "inventory-planner-sync"
      ) {
        return processImport(job);
      }
      if (job.data.type === "order-fulfillment") {
        return processOrderFulfillment(job);
      }
      // Default — only for actual tasks with taskId
      return processTask(job);
    },
    { concurrency: 3 },
  );

  const notificationWorker = createWorker(
    QUEUE_NAMES.NOTIFICATIONS,
    processNotification,
    { concurrency: 5 },
  );

  const waveWorker = createWorker(QUEUE_NAMES.WAVES, processWave, {
    concurrency: 2,
  });

  const shopifyWorker = createWorker(
    QUEUE_NAMES.SHOPIFY,
    processShopifyWebhook,
    { concurrency: 3 },
  );

  console.log("✅ Workers registered:");
  console.log(`   - ${QUEUE_NAMES.TASKS} (concurrency: 3)`);
  console.log(`   - ${QUEUE_NAMES.NOTIFICATIONS} (concurrency: 5)`);
  console.log(`   - ${QUEUE_NAMES.WAVES} (concurrency: 2)`);
  console.log(`   - ${QUEUE_NAMES.SHOPIFY} (concurrency: 3)`);

  await subscribe(CHANNELS.TASKS, (event) => {
    console.log(`📡 [Worker PubSub] ${event.type} — ${event.correlationId}`);
  });

  await subscribe(CHANNELS.SYSTEM, (event) => {
    console.log(`⚙️ [System Event] ${event.type}`);
  });

  console.log("\n👂 Pub/Sub subscriptions active");
  console.log("⏳ Waiting for jobs...\n");

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received, shutting down worker...`);
    await taskWorker.close();
    await notificationWorker.close();
    await waveWorker.close();
    await shopifyWorker.close();
    await closePubSub();
    await closeQueues();
    console.log("Worker shut down cleanly");
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("❌ Failed to start worker:", err);
  process.exit(1);
});
