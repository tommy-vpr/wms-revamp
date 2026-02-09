import type { TaskJobData } from "@wms/types";
import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueueTask(
  taskId: string,
  data: Omit<TaskJobData, "taskId">,
  options?: { priority?: number; delay?: number },
) {
  const queue = getQueue(QUEUE_NAMES.TASKS);
  return queue.add(
    `process-task:${taskId}`,
    { taskId, ...data },
    {
      priority: options?.priority,
      delay: options?.delay,
      jobId: `task-${taskId}`,
    },
  );
}
