import type { FastifyPluginAsync } from "fastify";
import { importService } from "@wms/domain";
import { enqueueProductImport } from "@wms/queue";
import { getQueue, QUEUE_NAMES } from "@wms/queue";

export const importsRoutes: FastifyPluginAsync = async (app) => {
  // ─── Product Import ─────────────────────────────────────

  // POST /api/products/import — enqueue product import job
  app.post<{
    Body: {
      products: Array<{
        product: {
          sku: string;
          name: string;
          brand?: string;
          category?: string;
        };
        variants: Array<{
          sku: string;
          upc?: string;
          name: string;
          barcode?: string;
          weight?: number;
        }>;
      }>;
    };
  }>("/products/import", async (req, reply) => {
    try {
      const job = await enqueueProductImport({
        products: req.body.products,
      });

      return reply.send({ success: true, jobId: job.id });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });

  // GET /api/products/import/job/:jobId — poll job status
  app.get<{ Params: { jobId: string } }>(
    "/products/import/job/:jobId",
    async (req, reply) => {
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
    },
  );

  // ─── Location Import ───────────────────────────────────

  // POST /api/locations/import — sync (runs inline, not queued)
  app.post<{ Body: { csv: string } }>(
    "/locations/import",
    async (req, reply) => {
      try {
        const result = await importService.importLocationsFromCSV(req.body.csv);
        return reply.send(result);
      } catch (err: any) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
  );

  // GET /api/locations/import/template — download CSV template
  app.get("/locations/import/template", async (_req, reply) => {
    const csv = importService.getLocationTemplate();
    return reply
      .header("Content-Type", "text/csv")
      .header(
        "Content-Disposition",
        'attachment; filename="location-import-template.csv"',
      )
      .send(csv);
  });
};
