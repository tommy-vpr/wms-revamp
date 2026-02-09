import type { PickingJobData } from "@wms/types";
import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueuePicking(
  orderId: string,
  data: Omit<PickingJobData, "orderId">,
) {
  const queue = getQueue(QUEUE_NAMES.TASKS);
  return queue.add(
    `picking:${orderId}`,
    { type: "picking", orderId, ...data },
    { jobId: `pick-${orderId}` },
  );
}
