import type { Job } from "@wms/queue";
import { enqueueTask } from "@wms/queue";
import { publish, CHANNELS } from "@wms/pubsub";

interface WaveJobData {
  waveId: string;
  orderIds: string[];
  count: number;
}

export async function processWave(job: Job<WaveJobData>): Promise<void> {
  const { waveId, orderIds } = job.data;

  console.log(
    `🌊 [Wave] Processing wave ${waveId} — ${orderIds.length} orders`,
  );

  await publish(CHANNELS.TASKS, "wave:started", {
    waveId,
    orderCount: orderIds.length,
  });

  // Fan out: enqueue each order as an individual task
  for (const orderId of orderIds) {
    await enqueueTask(orderId, {
      type: "order-fulfillment",
      orderId,
      waveId, // link back to the wave
    });

    await job.updateProgress(
      Math.round(((orderIds.indexOf(orderId) + 1) / orderIds.length) * 100),
    );
  }

  await publish(CHANNELS.TASKS, "wave:dispatched", {
    waveId,
    orderCount: orderIds.length,
  });

  console.log(`🌊 [Wave] ${waveId} — all ${orderIds.length} orders enqueued`);
}
