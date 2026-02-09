import { orderRepository, productRepository } from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";
import type {
  ShopifyOrderPayload,
  ShopifyLineItem,
} from "@wms/types";

export const shopifyService = {
  /**
   * Process a Shopify order/create webhook.
   * Maps Shopify payload → WMS Order + OrderLines.
   * Handles SKU matching and inventory reservation.
   */
  async processOrderCreate(
    shopifyOrderId: string,
    payload: ShopifyOrderPayload,
  ) {
    // 1. Idempotency — check if we already imported this order
    const existing = await orderRepository.findByShopifyOrderId(shopifyOrderId);
    if (existing) {
      console.log(
        `⚠️ Shopify order ${shopifyOrderId} already exists as ${existing.orderNumber}, skipping`,
      );
      return existing;
    }

    // 2. Map line items → match SKUs to our products
    const { lines, unmatchedCount } = await this.matchLineItems(
      payload.line_items,
    );

    // 3. Calculate total
    const totalAmount = lines.reduce(
      (sum, l) => sum + l.price * l.quantity,
      0,
    );

    // 4. Determine priority from Shopify tags
    const priority = this.extractPriority(payload.tags);

    // 5. Build customer name from shipping address
    const customerName = payload.shipping_address
      ? `${payload.shipping_address.first_name} ${payload.shipping_address.last_name}`
      : payload.email ?? "Unknown";

    // 6. Create the WMS order
    const order = await orderRepository.createFromShopify({
      orderNumber: payload.name, // "#1001"
      shopifyOrderId,
      customerName,
      customerEmail: payload.email ?? undefined,
      totalAmount,
      priority,
      notes: payload.note ?? undefined,
      shippingAddress: payload.shipping_address
        ? JSON.stringify(payload.shipping_address)
        : undefined,
      lines: {
        create: lines,
      },
    });

    // 7. Reserve inventory for matched items
    for (const line of lines) {
      if (line.productId) {
        await productRepository.reserveStock(line.productId, line.quantity);
      }
    }

    // 8. Publish sync event
    await publish(CHANNELS.TASKS, "shopify:order_synced", {
      shopifyOrderId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      totalAmount: order.totalAmount,
      itemCount: order.lines.length,
      matchedItems: order.lines.length - unmatchedCount,
      unmatchedItems: unmatchedCount,
    });

    console.log(
      `✅ Shopify order ${payload.name} synced → ${order.orderNumber} (${order.lines.length} items, ${unmatchedCount} unmatched)`,
    );

    return order;
  },

  /**
   * Process a Shopify order/updated webhook.
   * Updates status, customer info, line items if changed.
   */
  async processOrderUpdate(
    shopifyOrderId: string,
    payload: ShopifyOrderPayload,
  ) {
    const existing = await orderRepository.findByShopifyOrderId(shopifyOrderId);
    if (!existing) {
      // Order doesn't exist yet — treat as a create
      console.log(
        `⚠️ Shopify order ${shopifyOrderId} not found, treating update as create`,
      );
      return this.processOrderCreate(shopifyOrderId, payload);
    }

    // Only update if order is still in early stages
    if (["pending", "processing"].includes(existing.status)) {
      const customerName = payload.shipping_address
        ? `${payload.shipping_address.first_name} ${payload.shipping_address.last_name}`
        : existing.customerName;

      await orderRepository.updateStatus(existing.id, existing.status, {
        customerName,
        customerEmail: payload.email ?? existing.customerEmail,
        notes: payload.note ?? existing.notes,
      });

      await publish(CHANNELS.TASKS, "shopify:order_updated", {
        shopifyOrderId,
        orderId: existing.id,
        orderNumber: existing.orderNumber,
        message: "Order details updated from Shopify",
      });
    }

    return existing;
  },

  /**
   * Process a Shopify order/cancelled webhook.
   * Releases reserved inventory and cancels the order.
   */
  async processOrderCancel(
    shopifyOrderId: string,
    _payload: ShopifyOrderPayload,
  ) {
    const existing = await orderRepository.findByShopifyOrderId(shopifyOrderId);
    if (!existing) {
      console.log(
        `⚠️ Shopify order ${shopifyOrderId} not found for cancellation`,
      );
      return null;
    }

    // Don't cancel if already shipped
    if (["shipped", "completed"].includes(existing.status)) {
      console.log(
        `⚠️ Cannot cancel ${existing.orderNumber} — already ${existing.status}`,
      );
      return existing;
    }

    // Release reserved inventory
    for (const line of existing.lines) {
      await productRepository.releaseReserved(line.productId, line.quantity);
    }

    await orderRepository.updateStatus(existing.id, "cancelled");

    await publish(CHANNELS.TASKS, "shopify:order_cancelled", {
      shopifyOrderId,
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      message: "Order cancelled from Shopify",
    });

    console.log(`🚫 Shopify order ${existing.orderNumber} cancelled`);
    return existing;
  },

  // ─── Helpers ──────────────────────────────────────────────

  /**
   * Match Shopify line items to WMS products by SKU.
   * Returns mapped lines + count of unmatched items.
   */
  async matchLineItems(lineItems: ShopifyLineItem[]) {
    let unmatchedCount = 0;

    const lines = await Promise.all(
      lineItems.map(async (item) => {
        const product = await productRepository.findBySku(item.sku);

        if (!product) {
          unmatchedCount++;
          console.warn(`⚠️ SKU not found: ${item.sku} ("${item.title}")`);
        }

        return {
          productId: product?.id ?? "",
          quantity: item.quantity,
          price: parseFloat(item.price),
          matched: !!product,
          matchError: product ? undefined : `SKU not found: ${item.sku}`,
        };
      }),
    );

    return { lines, unmatchedCount };
  },

  /**
   * Extract priority from Shopify order tags.
   * Tags like "rush", "express", "priority" map to priority levels.
   */
  extractPriority(tags: string): string {
    const tagList = tags
      .toLowerCase()
      .split(",")
      .map((t) => t.trim());

    if (tagList.includes("express") || tagList.includes("rush")) return "high";
    if (tagList.includes("priority")) return "high";
    if (tagList.includes("low")) return "low";

    return "normal";
  },
};
