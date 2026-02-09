import { prisma } from "../client.js";

export const locationRepository = {
  findAll(active?: boolean) {
    return prisma.location.findMany({
      where: active !== undefined ? { active } : undefined,
      orderBy: { name: "asc" },
    });
  },

  findById(id: string) {
    return prisma.location.findUnique({
      where: { id },
      include: { inventoryUnits: { include: { product: true } } },
    });
  },

  findByName(name: string) {
    return prisma.location.findUnique({ where: { name } });
  },

  findByBarcode(barcode: string) {
    return prisma.location.findUnique({ where: { barcode } });
  },

  create(data: {
    name: string;
    barcode?: string;
    type?: string;
    zone?: string;
    aisle?: string;
    rack?: string;
    shelf?: string;
    bin?: string;
    pickSequence?: number;
  }) {
    return prisma.location.create({ data });
  },

  upsertByName(
    name: string,
    data: {
      barcode?: string;
      type?: string;
      zone?: string;
      aisle?: string;
      rack?: string;
      shelf?: string;
      bin?: string;
      pickSequence?: number;
    },
  ) {
    return prisma.location.upsert({
      where: { name },
      create: { name, ...data },
      update: data,
    });
  },

  update(
    id: string,
    data: Partial<{
      name: string;
      barcode: string;
      type: string;
      zone: string;
      active: boolean;
    }>,
  ) {
    return prisma.location.update({ where: { id }, data });
  },
};
