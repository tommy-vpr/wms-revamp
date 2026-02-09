import { getQueue } from "../factory.js";
import { QUEUE_NAMES } from "../names.js";

export async function enqueueProductImport(data: {
  products: Array<{
    product: { sku: string; name: string; brand?: string; category?: string };
    variants: Array<{
      sku: string;
      upc?: string;
      name: string;
      barcode?: string;
      weight?: number;
    }>;
  }>;
}) {
  const queue = getQueue(QUEUE_NAMES.TASKS);
  return queue.add(
    `import:products:${Date.now()}`,
    { type: "product-import", ...data },
    { jobId: `product-import-${Date.now()}` },
  );
}

export async function enqueueLocationImport(data: { csv: string }) {
  const queue = getQueue(QUEUE_NAMES.TASKS);
  return queue.add(
    `import:locations:${Date.now()}`,
    { type: "location-import", ...data },
    { jobId: `location-import-${Date.now()}` },
  );
}
