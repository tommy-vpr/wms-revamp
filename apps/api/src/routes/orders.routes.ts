import type { FastifyPluginAsync } from "fastify";
import { orderService } from "@wms/domain";

export const orderRoutes: FastifyPluginAsync = async (app) => {
  // GET /api/orders
  app.get<{ Querystring: { status?: string } }>("/", async (req, reply) => {
    const orders = await orderService.findAll(req.query.status);
    return reply.send({ success: true, data: orders });
  });

  // GET /api/orders/:id
  app.get<{ Params: { id: string } }>("/:id", async (req, reply) => {
    const order = await orderService.findById(req.params.id);
    if (!order)
      return reply
        .status(404)
        .send({ success: false, error: "Order not found" });
    return reply.send({ success: true, data: order });
  });

  // POST /api/orders
  app.post<{
    Body: {
      customerName: string;
      customerEmail?: string;
      priority?: string;
      lines: { productId: string; quantity: number }[];
    };
  }>("/", async (req, reply) => {
    try {
      const order = await orderService.create(req.body);
      return reply.status(201).send({ success: true, data: order });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });
};
