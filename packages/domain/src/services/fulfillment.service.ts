import {
  orderRepository,
  pickListRepository,
  packingRepository,
  productRepository,
} from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";

export const fulfillmentService = {
  /**
   * Start fulfillment for an order: update status → generate pick list
   */
  async startFulfillment(orderId: string) {
    const order = await orderRepository.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    // Move order to processing
    await orderRepository.updateStatus(orderId, "processing");

    await publish(CHANNELS.TASKS, "order:processing", {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: "processing",
      previousStatus: order.status,
    });

    // Generate pick list from order lines
    const items = order.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
    }));

    const pickList = await pickListRepository.create(orderId, items);

    // Move to picking
    await orderRepository.updateStatus(orderId, "picking");

    await publish(CHANNELS.TASKS, "picklist:generated", {
      pickListId: pickList.id,
      orderId,
      orderNumber: order.orderNumber,
      itemCount: pickList.items.length,
      items: pickList.items.map((item) => ({
        sku: item.product.sku,
        name: item.product.name,
        quantity: item.quantity,
        location: item.product.location,
      })),
    });

    return { order, pickList };
  },

  /**
   * Mark a single pick item as picked, auto-complete if all done
   */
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

    // All items picked → complete pick list
    if (pickedItems === totalItems) {
      await pickListRepository.updateStatus(pickList.id, "completed", {
        completedAt: new Date(),
      });

      await orderRepository.updateStatus(pickList.orderId, "picked");

      await publish(CHANNELS.TASKS, "picklist:completed", {
        pickListId: pickList.id,
        orderId: pickList.orderId,
        orderNumber: pickList.order.orderNumber,
      });
    }

    return { item, progress, allPicked: pickedItems === totalItems };
  },

  /**
   * Create packing task for a picked order
   */
  async startPacking(orderId: string) {
    const order = await orderRepository.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const packingTask = await packingRepository.create(orderId);

    await orderRepository.updateStatus(orderId, "packing");

    await publish(CHANNELS.TASKS, "packing:started", {
      packingTaskId: packingTask.id,
      orderNumber: order.orderNumber,
      status: "in_progress",
    });

    return packingTask;
  },

  /**
   * Complete packing with optional weight/notes
   */
  async completePacking(
    packingTaskId: string,
    data?: { weight?: number; notes?: string },
  ) {
    const task = await packingRepository.updateStatus(
      packingTaskId,
      "completed",
      {
        completedAt: new Date(),
        weight: data?.weight,
        notes: data?.notes,
      },
    );

    await orderRepository.updateStatus(task.orderId, "packed");

    await publish(CHANNELS.TASKS, "packing:completed", {
      packingTaskId: task.id,
      orderId: task.orderId,
      orderNumber: task.order.orderNumber,
      weight: data?.weight,
    });

    return task;
  },

  /**
   * Reserve inventory for an order
   */
  async reserveInventory(orderId: string) {
    const order = await orderRepository.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    for (const line of order.lines) {
      const product = await productRepository.findById(line.productId);
      if (!product) throw new Error(`Product ${line.productId} not found`);

      if (product.quantity < line.quantity) {
        throw new Error(
          `Insufficient stock for ${product.name}: ${product.quantity} available, ${line.quantity} requested`,
        );
      }

      await productRepository.updateQuantity(line.productId, {
        quantity: product.quantity - line.quantity,
        reserved: (product.reserved ?? 0) + line.quantity,
      });

      await publish(CHANNELS.TASKS, "inventory:updated", {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        previousQty: product.quantity,
        newQty: product.quantity - line.quantity,
        reserved: (product.reserved ?? 0) + line.quantity,
      });
    }

    return order;
  },

  /**
   * Get fulfillment status for an order
   */
  async getStatus(orderId: string) {
    const [order, pickList, packingTask] = await Promise.all([
      orderRepository.findById(orderId),
      pickListRepository.findByOrderId(orderId),
      packingRepository.findByOrderId(orderId),
    ]);

    if (!order) throw new Error(`Order ${orderId} not found`);

    return {
      order,
      pickList,
      packingTask,
      stage: order.status,
    };
  },
};
