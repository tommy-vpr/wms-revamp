import type { ShopifyJobData } from "@wms/types";
import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueueShopifyOrderCreate(data: ShopifyJobData) {
  const queue = getQueue(QUEUE_NAMES.SHOPIFY);
  return queue.add(
    `shopify:order-create:${data.shopifyOrderId}`,
    { type: "order-create", ...data },
    {
      jobId: data.idempotencyKey, // Prevents duplicate processing
      priority: 1,
    },
  );
}

export async function enqueueShopifyOrderUpdate(data: ShopifyJobData) {
  const queue = getQueue(QUEUE_NAMES.SHOPIFY);
  return queue.add(
    `shopify:order-update:${data.shopifyOrderId}`,
    { type: "order-update", ...data },
    {
      jobId: data.idempotencyKey,
      priority: 2,
    },
  );
}

export async function enqueueShopifyOrderCancel(data: ShopifyJobData) {
  const queue = getQueue(QUEUE_NAMES.SHOPIFY);
  return queue.add(
    `shopify:order-cancel:${data.shopifyOrderId}`,
    { type: "order-cancel", ...data },
    {
      jobId: data.idempotencyKey,
      priority: 1,
    },
  );
}
