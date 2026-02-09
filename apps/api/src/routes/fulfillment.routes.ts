import type { FastifyPluginAsync } from "fastify";
import { pickingService, packingService } from "@wms/domain";

export const fulfillmentRoutes: FastifyPluginAsync = async (app) => {
  // ─── Picking ────────────────────────────────────────────

  // POST /api/fulfill/pick/:orderId — generate pick list
  app.post<{ Params: { orderId: string } }>(
    "/pick/:orderId",
    async (req, reply) => {
      try {
        const pickList = await pickingService.generatePickList(
          req.params.orderId,
        );
        return reply.send({ success: true, data: pickList });
      } catch (err: any) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
  );

  // POST /api/fulfill/pick/:pickListId/start — start picking
  app.post<{ Params: { pickListId: string } }>(
    "/pick/:pickListId/start",
    async (req, reply) => {
      try {
        const pickList = await pickingService.startPicking(
          req.params.pickListId,
        );
        return reply.send({ success: true, data: pickList });
      } catch (err: any) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
  );

  // POST /api/fulfill/pick/item/:pickItemId — mark item picked
  app.post<{ Params: { pickItemId: string } }>(
    "/pick/item/:pickItemId",
    async (req, reply) => {
      try {
        const result = await pickingService.pickItem(req.params.pickItemId);
        return reply.send({ success: true, data: result });
      } catch (err: any) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
  );

  // GET /api/fulfill/pick/order/:orderId — get pick list for order
  app.get<{ Params: { orderId: string } }>(
    "/pick/order/:orderId",
    async (req, reply) => {
      const pickList = await pickingService.getPickList(req.params.orderId);
      if (!pickList)
        return reply
          .status(404)
          .send({ success: false, error: "No pick list found" });
      return reply.send({ success: true, data: pickList });
    },
  );

  // GET /api/fulfill/picklists — all pick lists
  app.get<{ Querystring: { status?: string } }>(
    "/picklists",
    async (req, reply) => {
      const lists = await pickingService.getAllPickLists(req.query.status);
      return reply.send({ success: true, data: lists });
    },
  );

  // ─── Packing ────────────────────────────────────────────

  // POST /api/fulfill/pack/:orderId — create packing task
  app.post<{ Params: { orderId: string } }>(
    "/pack/:orderId",
    async (req, reply) => {
      try {
        const task = await packingService.createPackingTask(req.params.orderId);
        return reply.send({ success: true, data: task });
      } catch (err: any) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
  );

  // POST /api/fulfill/pack/:packingTaskId/start — start packing
  app.post<{ Params: { packingTaskId: string } }>(
    "/pack/:packingTaskId/start",
    async (req, reply) => {
      try {
        const task = await packingService.startPacking(
          req.params.packingTaskId,
        );
        return reply.send({ success: true, data: task });
      } catch (err: any) {
        return reply.status(400).send({ success: false, error: err.message });
      }
    },
  );

  // POST /api/fulfill/pack/:packingTaskId/complete — complete packing
  app.post<{
    Params: { packingTaskId: string };
    Body: { weight?: number; notes?: string };
  }>("/pack/:packingTaskId/complete", async (req, reply) => {
    try {
      const task = await packingService.completePacking(
        req.params.packingTaskId,
        req.body,
      );
      return reply.send({ success: true, data: task });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });

  // GET /api/fulfill/pack/order/:orderId — get packing task for order
  app.get<{ Params: { orderId: string } }>(
    "/pack/order/:orderId",
    async (req, reply) => {
      const task = await packingService.getPackingTask(req.params.orderId);
      if (!task)
        return reply
          .status(404)
          .send({ success: false, error: "No packing task found" });
      return reply.send({ success: true, data: task });
    },
  );

  // GET /api/fulfill/packtasks — all packing tasks
  app.get<{ Querystring: { status?: string } }>(
    "/packtasks",
    async (req, reply) => {
      const tasks = await packingService.getAllPackingTasks(req.query.status);
      return reply.send({ success: true, data: tasks });
    },
  );

  // GET /api/fulfill/products — products list for order form
  app.get("/products", async (_req, reply) => {
    const { productRepository } = await import("@wms/db");
    const products = await productRepository.findAll();
    return reply.send({ success: true, data: products });
  });
};
