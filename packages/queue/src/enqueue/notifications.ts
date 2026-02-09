import type { NotificationJobData } from "@wms/types";
import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueueNotification(
  type: string,
  payload: Record<string, unknown>,
) {
  const queue = getQueue(QUEUE_NAMES.NOTIFICATIONS);
  return queue.add(`notify:${type}`, { type, ...payload });
}
