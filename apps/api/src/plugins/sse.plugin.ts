import fp from "fastify-plugin";
import { subscribe, CHANNELS } from "@wms/pubsub";

export const ssePlugin = fp(async (app) => {
  // ─── Connected clients ──────────────────────────────────
  const clients = new Set<import("http").ServerResponse>();

  function broadcast(event: any) {
    const data = `data: ${JSON.stringify(event)}\n\n`;
    for (const client of clients) {
      client.write(data);
    }
  }

  // ─── Subscribe once at server start ─────────────────────
  const channels = Object.values(CHANNELS);
  for (const channel of channels) {
    await subscribe(channel, broadcast);
  }
  console.log(`📡 SSE broadcasting on ${channels.length} channels`);

  // ─── SSE endpoint ───────────────────────────────────────
  app.get("/events", async (req, reply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": req.headers.origin || "*",
      "Access-Control-Allow-Credentials": "true",
    });

    reply.raw.write(`data: ${JSON.stringify({ type: "connected" })}\n\n`);

    clients.add(reply.raw);

    reply.raw.on("close", () => {
      clients.delete(reply.raw);
      console.log(`📡 SSE client disconnected (${clients.size} remaining)`);
    });
  });
});
