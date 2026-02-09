import {
  orderRepository,
  pickListRepository,
  productRepository,
} from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";

export const pickingService = {
  async generatePickList(orderId: string) {
    const order = await orderRepository.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    // Check if pick list already exists
    const existing = await pickListRepository.findByOrderId(orderId);
    if (existing) return existing;

    // Create pick list from order lines
    const items = order.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
    }));

    const pickList = await pickListRepository.create(orderId, items);

    // Update order status
    await orderRepository.updateStatus(orderId, "picking");

    await publish(CHANNELS.TASKS, "picklist:generated", {
      pickListId: pickList.id,
      orderId,
      orderNumber: order.orderNumber,
      itemCount: items.length,
      items: pickList.items.map((i) => ({
        sku: i.product.sku,
        name: i.product.name,
        quantity: i.quantity,
        location: i.product.location,
      })),
    });

    return pickList;
  },

  async startPicking(pickListId: string) {
    const pickList = await pickListRepository.updateStatus(
      pickListId,
      "in_progress",
      {
        startedAt: new Date(),
      },
    );

    await publish(CHANNELS.TASKS, "fulfillment:pick_started", {
      pickListId,
      orderId: pickList.orderId,
      orderNumber: pickList.order.orderNumber,
    });

    return pickList;
  },

  async pickItem(pickItemId: string) {
    const item = await pickListRepository.markItemPicked(pickItemId);
    const pickList = await pickListRepository.findById(item.pickListId);
    if (!pickList) throw new Error("Pick list not found");

    const totalItems = pickList.items.length;
    const pickedItems = pickList.items.filter((i) => i.picked).length;
    const progress = Math.round((pickedItems / totalItems) * 100);

    await publish(CHANNELS.TASKS, "picklist:item_picked", {
      pickListId: pickList.id,
      orderNumber: pickList.order.orderNumber,
      sku: item.product.sku,
      name: item.product.name,
      quantity: item.quantity,
      location: item.product.location,
      progress,
    });

    // All items picked?
    if (pickedItems === totalItems) {
      await pickListRepository.updateStatus(pickList.id, "completed", {
        completedAt: new Date(),
      });

      await orderRepository.updateStatus(pickList.orderId, "picked");

      await publish(CHANNELS.TASKS, "fulfillment:pick_completed", {
        pickListId: pickList.id,
        orderId: pickList.orderId,
        orderNumber: pickList.order.orderNumber,
      });
    }

    return { item, progress, allPicked: pickedItems === totalItems };
  },

  async getPickList(orderId: string) {
    return pickListRepository.findByOrderId(orderId);
  },

  async getAllPickLists(status?: string) {
    return pickListRepository.findMany(status);
  },
};
