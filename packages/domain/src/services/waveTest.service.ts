import { orderRepository, productRepository } from "@wms/db";
import { enqueueWave } from "@wms/queue";
import { randomUUID } from "node:crypto";

export const waveTestService = {
  async startWave(count = 1) {
    const products = await productRepository.findAll();

    if (products.length === 0) {
      throw new Error(
        "No products found. Seed products before running wave test.",
      );
    }

    const waveId = randomUUID();
    const orderIds: string[] = [];

    for (let i = 0; i < count; i++) {
      const lineCount = Math.min(
        Math.floor(Math.random() * 3) + 1,
        products.length,
      );

      const selected = shuffle(products).slice(0, lineCount);

      const lines = selected.map((p) => ({
        productId: p.id,
        quantity: Math.floor(Math.random() * 3) + 1,
        price: p.price,
      }));

      const totalAmount = lines.reduce(
        (sum, l) => sum + l.price * l.quantity,
        0,
      );

      const order = await orderRepository.create({
        orderNumber: `WAVE-${Date.now()}-${i}`,
        customerName: "Wave Test",
        priority: "normal",
        totalAmount,
        lines: { create: lines },
      });

      orderIds.push(order.id);
    }

    // Enqueue the WAVE as a single job — the wave processor fans out to individual tasks
    await enqueueWave(waveId, { orderIds, count });

    return {
      waveId,
      created: orderIds.length,
      orders: orderIds,
    };
  },
};

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}
