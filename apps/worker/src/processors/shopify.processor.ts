import { shopifyService } from "@wms/domain";
import { publish, CHANNELS } from "@wms/pubsub";
import type { Job } from "bullmq";
import type { ShopifyOrderPayload } from "@wms/types";

interface ShopifyJobPayload {
  type: "order-create" | "order-update" | "order-cancel";
  shopifyOrderId: string;
  orderName: string;
  payload: ShopifyOrderPayload;
  receivedAt: string;
  idempotencyKey: string;
}

export async function processShopifyWebhook(job: Job<ShopifyJobPayload>) {
  const { type, shopifyOrderId, orderName, payload } = job.data;

  console.log(
    `\n🛍️  Processing Shopify ${type}: ${orderName ?? shopifyOrderId}`,
  );

  try {
    switch (type) {
      case "order-create": {
        await job.updateProgress(10);
        const order = await shopifyService.processOrderCreate(
          shopifyOrderId,
          payload,
        );
        await job.updateProgress(100);
        return {
          success: true,
          orderId: order.id,
          orderNumber: order.orderNumber,
        };
      }

      case "order-update": {
        await job.updateProgress(10);
        const order = await shopifyService.processOrderUpdate(
          shopifyOrderId,
          payload,
        );
        await job.updateProgress(100);
        return {
          success: true,
          orderId: order?.id,
          orderNumber: order?.orderNumber,
        };
      }

      case "order-cancel": {
        await job.updateProgress(10);
        const order = await shopifyService.processOrderCancel(
          shopifyOrderId,
          payload,
        );
        await job.updateProgress(100);
        return {
          success: true,
          orderId: order?.id,
          orderNumber: order?.orderNumber,
          cancelled: true,
        };
      }

      default:
        throw new Error(`Unknown Shopify job type: ${type}`);
    }
  } catch (error: any) {
    console.error(
      `❌ Shopify ${type} failed for ${shopifyOrderId}:`,
      error.message,
    );

    await publish(CHANNELS.TASKS, "shopify:sync_failed", {
      shopifyOrderId,
      orderName: orderName ?? shopifyOrderId,
      error: error.message,
    });

    throw error; // Let BullMQ handle retry
  }
}
