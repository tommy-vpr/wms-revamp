import type { FastifyPluginAsync } from "fastify";
import { inventoryService } from "@wms/domain";

export const inventoryRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/inventory
  app.get<{
    Querystring: {
      skip?: string;
      take?: string;
      status?: string;
      zone?: string;
      q?: string;
    };
  }>("/", async (req, reply) => {
    const data = await inventoryService.findMany({
      skip: Number(req.query.skip || 0),
      take: Number(req.query.take || 50),
      status: req.query.status || undefined,
      zone: req.query.zone || undefined,
      search: req.query.q || undefined,
    });
    return reply.send({ success: true, ...data });
  });

  // GET /api/inventory/stats
  app.get("/stats", async (_req, reply) => {
    const stats = await inventoryService.getStats();
    return reply.send({ success: true, ...stats });
  });

  // GET /api/inventory/locations
  app.get<{ Querystring: { active?: string } }>(
    "/locations",
    async (req, reply) => {
      const active =
        req.query.active === "true"
          ? true
          : req.query.active === "false"
            ? false
            : undefined;
      const locations = await inventoryService.getLocations(active);
      return reply.send({ success: true, locations });
    },
  );

  // GET /api/inventory/locations/:id
  app.get<{ Params: { id: string } }>("/locations/:id", async (req, reply) => {
    const location = await inventoryService.getLocationById(req.params.id);
    if (!location) {
      return reply.status(404).send({ success: false, error: "Not found" });
    }
    return reply.send({ success: true, data: location });
  });

  // GET /api/inventory/:id
  app.get<{ Params: { id: string } }>("/:id", async (req, reply) => {
    const unit = await inventoryService.findById(req.params.id);
    if (!unit) {
      return reply.status(404).send({ success: false, error: "Not found" });
    }
    return reply.send({ success: true, ...unit });
  });

  // POST /api/inventory/:id/adjust
  app.post<{
    Params: { id: string };
    Body: { newQuantity: number; reason: string };
  }>("/:id/adjust", async (req, reply) => {
    try {
      const result = await inventoryService.adjustQuantity(
        req.params.id,
        req.body.newQuantity,
        req.body.reason,
      );
      return reply.send({ success: true, data: result });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });

  // POST /api/inventory/:id/move
  app.post<{
    Params: { id: string };
    Body: { newLocationId: string; quantity?: number };
  }>("/:id/move", async (req, reply) => {
    try {
      const result = await inventoryService.moveInventory(
        req.params.id,
        req.body.newLocationId,
        req.body.quantity,
      );
      return reply.send({ success: true, data: result });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });

  // POST /api/inventory/:id/damage
  app.post<{
    Params: { id: string };
    Body: { quantity?: number; reason: string };
  }>("/:id/damage", async (req, reply) => {
    try {
      const result = await inventoryService.markDamaged(
        req.params.id,
        req.body.quantity,
        req.body.reason,
      );
      return reply.send({ success: true, data: result });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });
};
