import { orderRepository, packingRepository } from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";

export const packingService = {
  async createPackingTask(orderId: string) {
    const order = await orderRepository.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const existing = await packingRepository.findByOrderId(orderId);
    if (existing) return existing;

    const task = await packingRepository.create(orderId);

    await orderRepository.updateStatus(orderId, "packing");

    await publish(CHANNELS.TASKS, "packing:started", {
      packingTaskId: task.id,
      orderNumber: order.orderNumber,
      status: "pending",
    });

    return task;
  },

  async startPacking(packingTaskId: string) {
    const task = await packingRepository.updateStatus(
      packingTaskId,
      "in_progress",
      {
        startedAt: new Date(),
      },
    );

    await publish(CHANNELS.TASKS, "fulfillment:pack_started", {
      packingTaskId,
      orderId: task.orderId,
      orderNumber: task.order.orderNumber,
    });

    return task;
  },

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

    await publish(CHANNELS.TASKS, "fulfillment:pack_completed", {
      packingTaskId,
      orderId: task.orderId,
      orderNumber: task.order.orderNumber,
      weight: data?.weight,
    });

    return task;
  },

  async getPackingTask(orderId: string) {
    return packingRepository.findByOrderId(orderId);
  },

  async getAllPackingTasks(status?: string) {
    return packingRepository.findMany(status);
  },
};
