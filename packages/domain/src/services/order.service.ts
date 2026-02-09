import { orderRepository, productRepository } from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";
import { enqueueTask } from "@wms/queue";

export const orderService = {
  async create(input: {
    customerName: string;
    customerEmail?: string;
    priority?: string;
    lines: { productId: string; quantity: number }[];
  }) {
    // Look up prices
    const lineData = await Promise.all(
      input.lines.map(async (line) => {
        const product = await productRepository.findById(line.productId);
        if (!product) throw new Error(`Product ${line.productId} not found`);
        if (product.quantity < line.quantity) {
          throw new Error(
            `Insufficient stock for ${product.name}: ${product.quantity} available, ${line.quantity} requested`,
          );
        }
        return {
          productId: line.productId,
          quantity: line.quantity,
          price: product.price,
        };
      }),
    );

    const totalAmount = lineData.reduce(
      (sum, l) => sum + l.price * l.quantity,
      0,
    );

    const order = await orderRepository.create({
      orderNumber: `ORD-${Date.now()}`,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      priority: input.priority ?? "normal",
      totalAmount,
      lines: { create: lineData },
    });

    await publish(CHANNELS.TASKS, "order:created", {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      totalAmount: order.totalAmount,
      itemCount: order.lines.length,
      priority: order.priority,
    });

    return order;
  },

  async findAll(status?: string) {
    return orderRepository.findMany(status);
  },

  async findById(id: string) {
    return orderRepository.findById(id);
  },
};
