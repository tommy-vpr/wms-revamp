import type { FastifyPluginAsync } from "fastify";
import { inventoryPlannerService } from "@wms/domain";
import { getQueue, QUEUE_NAMES } from "@wms/queue";

export const inventoryPlannerRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/inventory-planner/status
  app.get("/status", async (_req, reply) => {
    const status = await inventoryPlannerService.getStatus();
    return reply.send(status);
  });

  // POST /api/inventory-planner/sync — trigger sync job
  app.post("/sync", async (_req, reply) => {
    try {
      const queue = getQueue(QUEUE_NAMES.TASKS);
      const job = await queue.add(
        `ip-sync:${Date.now()}`,
        { type: "inventory-planner-sync" },
        { jobId: `ip-sync-${Date.now()}` },
      );
      return reply.send({ success: true, jobId: job.id });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });

  // GET /api/inventory-planner/sync/:jobId — poll job status
  app.get<{ Params: { jobId: string } }>("/sync/:jobId", async (req, reply) => {
    const queue = getQueue(QUEUE_NAMES.TASKS);
    const job = await queue.getJob(req.params.jobId);

    if (!job) {
      return reply.status(404).send({ error: "Job not found" });
    }

    const state = await job.getState();
    const progress = job.progress;

    return reply.send({
      jobId: job.id,
      state,
      progress: typeof progress === "number" ? progress : 0,
      result: job.returnvalue || undefined,
      failedReason: job.failedReason || undefined,
    });
  });
};
