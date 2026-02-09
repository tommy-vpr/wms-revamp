import type { WaveJobData } from "@wms/types";
import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueueWave(
  waveId: string,
  data: Omit<WaveJobData, "waveId">,
  options?: { priority?: number },
) {
  const queue = getQueue(QUEUE_NAMES.WAVES);
  return queue.add(
    `process-wave:${waveId}`,
    { waveId, ...data },
    {
      priority: options?.priority,
      jobId: `wave-${waveId}`,
    },
  );
}
