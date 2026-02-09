import { prisma } from "../client.js";

export const inventoryRepository = {
  // ─── Queries ──────────────────────────────────────────────

  findMany(params: {
    skip?: number;
    take?: number;
    status?: string;
    zone?: string;
    search?: string;
  }) {
    const { skip = 0, take = 50, status, zone, search } = params;

    const where: any = {};
    if (status) where.status = status;
    if (zone) where.location = { zone };
    if (search) {
      where.OR = [
        { product: { sku: { contains: search, mode: "insensitive" } } },
        { product: { name: { contains: search, mode: "insensitive" } } },
        { location: { name: { contains: search, mode: "insensitive" } } },
        { lotNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    return prisma.$transaction([
      prisma.inventoryUnit.findMany({
        where,
        include: {
          product: true,
          location: true,
        },
        orderBy: { updatedAt: "desc" },
        skip,
        take,
      }),
      prisma.inventoryUnit.count({ where }),
    ]);
  },

  findById(id: string) {
    return prisma.inventoryUnit.findUnique({
      where: { id },
      include: {
        product: true,
        location: true,
      },
    });
  },

  findByProductAndLocation(productId: string, locationId: string) {
    return prisma.inventoryUnit.findFirst({
      where: { productId, locationId, status: "AVAILABLE" },
    });
  },

  // ─── Stats ────────────────────────────────────────────────

  async getStats() {
    const [totalAgg, byStatus, lowStock, expiring] = await prisma.$transaction([
      prisma.inventoryUnit.aggregate({
        _sum: { quantity: true },
        _count: true,
      }),
      prisma.inventoryUnit.groupBy({
        by: ["status"],
        orderBy: { status: "asc" },
        _sum: { quantity: true },
        _count: true,
      }),
      prisma.inventoryUnit.count({
        where: { quantity: { lte: 5 }, status: "AVAILABLE" },
      }),
      prisma.inventoryUnit.count({
        where: {
          expiryDate: {
            lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
          status: "AVAILABLE",
        },
      }),
    ]);

    const available = byStatus.find((s) => s.status === "AVAILABLE");
    const reserved = byStatus.find((s) => s.status === "RESERVED");

    return {
      totalUnits: totalAgg._count,
      totalQuantity: totalAgg._sum.quantity ?? 0,
      availableQuantity: available?._sum?.quantity ?? 0,
      reservedQuantity: reserved?._sum?.quantity ?? 0,
      byStatus: byStatus.map((s) => ({
        status: s.status,
        quantity: s._sum?.quantity ?? 0,
        count: s._count,
      })),
      lowStockCount: lowStock,
      expiringCount: expiring,
    };
  },

  // ─── Mutations ────────────────────────────────────────────

  create(data: {
    productId: string;
    locationId: string;
    quantity: number;
    status?: string;
    lotNumber?: string;
    expiryDate?: Date;
    unitCost?: number;
    receivedFrom?: string;
  }) {
    return prisma.inventoryUnit.create({ data });
  },

  upsertByProductAndLocation(
    productId: string,
    locationId: string,
    quantity: number,
  ) {
    // Find existing or create
    return prisma.$transaction(async (tx) => {
      const existing = await tx.inventoryUnit.findFirst({
        where: { productId, locationId, status: "AVAILABLE" },
      });

      if (existing) {
        return { unit: existing, created: false };
      }

      const unit = await tx.inventoryUnit.create({
        data: { productId, locationId, quantity },
      });
      return { unit, created: true };
    });
  },

  updateQuantity(id: string, quantity: number) {
    return prisma.inventoryUnit.update({
      where: { id },
      data: { quantity, updatedAt: new Date() },
    });
  },

  updateStatus(id: string, status: string) {
    return prisma.inventoryUnit.update({
      where: { id },
      data: { status },
    });
  },

  moveLocation(id: string, newLocationId: string) {
    return prisma.inventoryUnit.update({
      where: { id },
      data: { locationId: newLocationId },
    });
  },

  async splitAndMove(id: string, newLocationId: string, quantity: number) {
    return prisma.$transaction(async (tx) => {
      const unit = await tx.inventoryUnit.findUniqueOrThrow({ where: { id } });

      // Decrement source
      await tx.inventoryUnit.update({
        where: { id },
        data: { quantity: { decrement: quantity } },
      });

      // Create at new location
      const newUnit = await tx.inventoryUnit.create({
        data: {
          productId: unit.productId,
          locationId: newLocationId,
          quantity,
          status: unit.status,
          lotNumber: unit.lotNumber,
          unitCost: unit.unitCost,
        },
      });

      return newUnit;
    });
  },

  async markDamaged(id: string, quantity?: number) {
    return prisma.$transaction(async (tx) => {
      const unit = await tx.inventoryUnit.findUniqueOrThrow({ where: { id } });

      if (!quantity || quantity >= unit.quantity) {
        // Mark entire unit as damaged
        return tx.inventoryUnit.update({
          where: { id },
          data: { status: "DAMAGED" },
        });
      }

      // Partial damage — split
      await tx.inventoryUnit.update({
        where: { id },
        data: { quantity: { decrement: quantity } },
      });

      return tx.inventoryUnit.create({
        data: {
          productId: unit.productId,
          locationId: unit.locationId,
          quantity,
          status: "DAMAGED",
          lotNumber: unit.lotNumber,
        },
      });
    });
  },
};
