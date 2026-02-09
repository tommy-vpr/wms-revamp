import { prisma } from "../client.js";

export const packingRepository = {
  create(orderId: string) {
    return prisma.packingTask.create({
      data: { orderId },
      include: {
        order: { include: { lines: { include: { product: true } } } },
      },
    });
  },

  findByOrderId(orderId: string) {
    return prisma.packingTask.findUnique({
      where: { orderId },
      include: {
        order: { include: { lines: { include: { product: true } } } },
      },
    });
  },

  findById(id: string) {
    return prisma.packingTask.findUnique({
      where: { id },
      include: {
        order: { include: { lines: { include: { product: true } } } },
      },
    });
  },

  updateStatus(id: string, status: string, extra?: Record<string, any>) {
    return prisma.packingTask.update({
      where: { id },
      data: { status, ...extra },
      include: {
        order: { include: { lines: { include: { product: true } } } },
      },
    });
  },

  findMany(status?: string) {
    return prisma.packingTask.findMany({
      where: status ? { status } : undefined,
      include: {
        order: { include: { lines: { include: { product: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
