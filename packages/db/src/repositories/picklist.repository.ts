import { prisma } from "../client.js";

export const pickListRepository = {
  create(orderId: string, items: { productId: string; quantity: number }[]) {
    return prisma.pickList.create({
      data: {
        orderId,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        },
      },
      include: {
        items: { include: { product: true } },
        order: true,
      },
    });
  },

  findByOrderId(orderId: string) {
    return prisma.pickList.findUnique({
      where: { orderId },
      include: {
        items: { include: { product: true } },
        order: true,
      },
    });
  },

  findById(id: string) {
    return prisma.pickList.findUnique({
      where: { id },
      include: {
        items: { include: { product: true } },
        order: true,
      },
    });
  },

  async markItemPicked(pickItemId: string) {
    return prisma.pickItem.update({
      where: { id: pickItemId },
      data: { picked: true, pickedAt: new Date() },
      include: { product: true, pickList: true },
    });
  },

  async updateStatus(id: string, status: string, extra?: Record<string, any>) {
    return prisma.pickList.update({
      where: { id },
      data: { status, ...extra },
      include: {
        items: { include: { product: true } },
        order: true,
      },
    });
  },

  findMany(status?: string) {
    return prisma.pickList.findMany({
      where: status ? { status } : undefined,
      include: {
        items: { include: { product: true } },
        order: true,
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
