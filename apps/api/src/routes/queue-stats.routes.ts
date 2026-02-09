import type { FastifyPluginAsync } from "fastify";
import { getQueue, QUEUE_NAMES } from "@wms/queue";
import type { QueueName } from "@wms/queue";

interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export const queueStatsRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/queues — all queue stats
  app.get("/", async (_req, reply) => {
    const names = Object.values(QUEUE_NAMES) as QueueName[];

    const stats: QueueStats[] = await Promise.all(
      names.map(async (name) => {
        const queue = getQueue(name);
        const [waiting, active, completed, failed, delayed] = await Promise.all(
          [
            queue.getWaitingCount(),
            queue.getActiveCount(),
            queue.getCompletedCount(),
            queue.getFailedCount(),
            queue.getDelayedCount(),
          ],
        );

        return { name, waiting, active, completed, failed, delayed };
      }),
    );

    return reply.send({ success: true, data: stats });
  });

  // GET /api/queues/:name/jobs — recent jobs for a specific queue
  app.get<{
    Params: { name: string };
    Querystring: { status?: string; limit?: string };
  }>("/:name/jobs", async (req, reply) => {
    const { name } = req.params;
    const status = (req.query.status ?? "completed") as
      | "completed"
      | "failed"
      | "active"
      | "waiting"
      | "delayed";
    const limit = parseInt(req.query.limit ?? "20", 10);

    const validNames = Object.values(QUEUE_NAMES) as string[];
    if (!validNames.includes(name)) {
      return reply
        .status(400)
        .send({ success: false, error: `Invalid queue: ${name}` });
    }

    const queue = getQueue(name as QueueName);
    const jobs = await queue.getJobs([status], 0, limit - 1);

    const mapped = jobs.map((job) => ({
      id: job.id,
      name: job.name,
      data: job.data,
      status,
      attempts: job.attemptsMade,
      timestamp: job.timestamp,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
      failedReason: job.failedReason,
      progress: job.progress,
    }));

    return reply.send({ success: true, data: mapped });
  });
};
