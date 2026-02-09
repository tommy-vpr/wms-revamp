/**
 * Shopify Webhook Routes
 * Receives webhooks, validates HMAC, enqueues for background processing.
 *
 * Pattern: Route → enqueue (fast 200) → Worker picks up → Processor → Service → Repo
 */

import type { FastifyPluginAsync } from "fastify";
import crypto from "crypto";
import {
  enqueueShopifyOrderCreate,
  enqueueShopifyOrderUpdate,
  enqueueShopifyOrderCancel,
} from "@wms/queue";
import { publish, CHANNELS } from "@wms/pubsub";

// ─── HMAC Verification ──────────────────────────────────────

function verifyShopifyWebhook(
  body: string,
  signature: string,
  secret: string,
): boolean {
  const hash = crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest("base64");
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(signature));
}

// ─── Routes ─────────────────────────────────────────────────

export const shopifyWebhookRoutes: FastifyPluginAsync = async (app) => {
  // Override body parser for raw body access (HMAC needs raw string)
  app.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (_req, body, done) => {
      done(null, body);
    },
  );

  /**
   * POST /webhooks/shopify/orders/create
   */
  app.post("/orders/create", async (request, reply) => {
    const signature = request.headers["x-shopify-hmac-sha256"] as string;
    const rawBody = request.body as string;

    // 1. Verify HMAC signature
    const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
    if (webhookSecret && signature) {
      if (!verifyShopifyWebhook(rawBody, signature, webhookSecret)) {
        request.log.warn("Shopify webhook HMAC verification failed");
        return reply.status(401).send({ error: "Invalid signature" });
      }
    }

    // 2. Parse payload
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return reply.status(400).send({ error: "Invalid JSON" });
    }

    const shopifyOrderId = (payload.id as number)?.toString();
    const orderName = payload.name as string;

    if (!shopifyOrderId) {
      return reply.status(400).send({ error: "Missing order ID" });
    }

    request.log.info(
      { shopifyOrderId, orderName },
      "Shopify order/create webhook received",
    );

    // 3. Enqueue for background processing
    const job = await enqueueShopifyOrderCreate({
      shopifyOrderId,
      orderName,
      payload: payload as any,
      receivedAt: new Date().toISOString(),
      idempotencyKey: `shopify-order-create-${shopifyOrderId}`,
    });

    // 4. Broadcast webhook received event
    await publish(CHANNELS.TASKS, "shopify:webhook_received", {
      shopifyOrderId,
      orderName,
      jobId: job.id,
      receivedAt: new Date().toISOString(),
    });

    request.log.info(
      { jobId: job.id, shopifyOrderId },
      "Shopify order enqueued for processing",
    );

    // 5. Return 200 immediately (Shopify expects < 5s response)
    return reply.status(200).send({
      success: true,
      jobId: job.id,
      message: `Order ${orderName} queued for processing`,
    });
  });

  /**
   * POST /webhooks/shopify/orders/updated
   */
  app.post("/orders/updated", async (request, reply) => {
    const signature = request.headers["x-shopify-hmac-sha256"] as string;
    const rawBody = request.body as string;

    const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
    if (webhookSecret && signature) {
      if (!verifyShopifyWebhook(rawBody, signature, webhookSecret)) {
        return reply.status(401).send({ error: "Invalid signature" });
      }
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return reply.status(400).send({ error: "Invalid JSON" });
    }

    const shopifyOrderId = (payload.id as number)?.toString();
    const orderName = payload.name as string;

    if (!shopifyOrderId) {
      return reply.status(400).send({ error: "Missing order ID" });
    }

    request.log.info(
      { shopifyOrderId, orderName },
      "Shopify order/updated webhook received",
    );

    const job = await enqueueShopifyOrderUpdate({
      shopifyOrderId,
      orderName,
      payload: payload as any,
      receivedAt: new Date().toISOString(),
      idempotencyKey: `shopify-order-update-${shopifyOrderId}-${Date.now()}`,
    });

    return reply.status(200).send({
      success: true,
      jobId: job.id,
      message: `Order ${orderName} update queued`,
    });
  });

  /**
   * POST /webhooks/shopify/orders/cancelled
   */
  app.post("/orders/cancelled", async (request, reply) => {
    const signature = request.headers["x-shopify-hmac-sha256"] as string;
    const rawBody = request.body as string;

    const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
    if (webhookSecret && signature) {
      if (!verifyShopifyWebhook(rawBody, signature, webhookSecret)) {
        return reply.status(401).send({ error: "Invalid signature" });
      }
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return reply.status(400).send({ error: "Invalid JSON" });
    }

    const shopifyOrderId = (payload.id as number)?.toString();
    const orderName = payload.name as string;

    if (!shopifyOrderId) {
      return reply.status(400).send({ error: "Missing order ID" });
    }

    request.log.info(
      { shopifyOrderId, orderName },
      "Shopify order/cancelled webhook received",
    );

    const job = await enqueueShopifyOrderCancel({
      shopifyOrderId,
      orderName,
      payload: payload as any,
      receivedAt: new Date().toISOString(),
      idempotencyKey: `shopify-order-cancel-${shopifyOrderId}`,
    });

    return reply.status(200).send({
      success: true,
      jobId: job.id,
      message: `Order ${orderName} cancellation queued`,
    });
  });
};
