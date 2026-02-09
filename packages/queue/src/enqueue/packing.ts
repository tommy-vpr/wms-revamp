import type { PackingJobData } from "@wms/types";
import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueuePacking(
  orderId: string,
  data: Omit<PackingJobData, "orderId">,
) {
  const queue = getQueue(QUEUE_NAMES.TASKS);
  return queue.add(
    `packing:${orderId}`,
    { type: "packing", orderId, ...data },
    { jobId: `pack-${orderId}` },
  );
}
