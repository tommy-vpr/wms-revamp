import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { taskRoutes } from "./routes/tasks.routes.js";
import { orderRoutes } from "./routes/orders.routes.js";
import { fulfillmentRoutes } from "./routes/fulfillment.routes.js";
import { inventoryRoutes } from "./routes/inventory.routes.js";
import { importsRoutes } from "./routes/imports.routes.js";

import { ssePlugin } from "./plugins/sse.plugin.js";
import { waveTestRoutes } from "./routes/wave-test.routes.js";
import { queueStatsRoutes } from "./routes/queue-stats.routes.js";
import { shopifyWebhookRoutes } from "./routes/webhooks/shopify/orders.routes.js";
import { inventoryPlannerRoutes } from "./routes/inventory-planner.routes.js";

export async function buildApp() {
  const app = Fastify({
    logger: {
      transport: {
        target: "pino-pretty",
        options: { colorize: true },
      },
    },
  });

  // Plugins
  await app.register(cors, { origin: true });

  // Serve static dashboard
  await app.register(fastifyStatic, {
    root: path.resolve(import.meta.dirname, "../public"),
    prefix: "/",
  });

  // SSE — real-time event stream
  await app.register(ssePlugin);

  // Health check
  app.get("/health", async () => ({
    status: "ok",
    timestamp: new Date().toISOString(),
  }));

  // Routes
  await app.register(taskRoutes, { prefix: "/api/tasks" });
  await app.register(orderRoutes, { prefix: "/api/orders" });
  await app.register(fulfillmentRoutes, { prefix: "/api/fulfill" });
  await app.register(waveTestRoutes, { prefix: "/api/wave" });
  await app.register(queueStatsRoutes, { prefix: "/api/queues" });
  await app.register(inventoryRoutes, { prefix: "/api/inventory" });
  await app.register(inventoryPlannerRoutes, {
    prefix: "/api/inventory-planner",
  });

  await app.register(importsRoutes, { prefix: "/api" });
  await app.register(shopifyWebhookRoutes, {
    prefix: "/webhooks/shopify",
  });
  return app;
}
