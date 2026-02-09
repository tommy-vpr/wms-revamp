import { prisma } from "@wms/db";

const IP_API = process.env.INVENTORY_PLANNER_API || "";
const IP_KEY = process.env.INVENTORY_PLANNER_KEY || "";
const IP_ACCOUNT = process.env.INVENTORY_PLANNER_ACCOUNT || "";

export const inventoryPlannerService = {
  async getStatus() {
    const configured = !!(IP_API && IP_KEY && IP_ACCOUNT);

    // Get last sync metadata from a simple key-value or just return null
    const lastSync = await getLastSyncMeta();

    // Queue stats — we'll just return empty for now
    return {
      configured,
      stats: null,
      lastSync,
      queue: { waiting: 0, active: 0, completed: 0, failed: 0 },
      syncInProgress: false,
    };
  },

  async runSync() {
    if (!IP_API || !IP_KEY || !IP_ACCOUNT) {
      throw new Error("Inventory Planner not configured");
    }

    let updated = 0;
    let unchanged = 0;
    let skipped = 0;
    let created = 0;
    let unassignedCount = 0;
    const errors: string[] = [];

    try {
      // Fetch from Inventory Planner API
      const res = await fetch(`${IP_API}/api/v1/variants`, {
        headers: {
          Authorization: `Bearer ${IP_KEY}`,
          Account: IP_ACCOUNT,
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        throw new Error(`IP API returned ${res.status}: ${res.statusText}`);
      }

      const data: any = await res.json();
      const variants = Array.isArray(data)
        ? data
        : data.variants || data.data || [];

      for (const variant of variants) {
        const sku = variant.sku || variant.variant_sku;
        const qty = variant.on_hand ?? variant.quantity ?? variant.available;

        if (!sku || qty === undefined) {
          skipped++;
          continue;
        }

        try {
          // Find product by SKU
          const product = await prisma.product.findFirst({
            where: { sku: { equals: sku, mode: "insensitive" } },
          });

          if (!product) {
            skipped++;
            continue;
          }

          // Find inventory unit for this product
          const inventoryUnit = await prisma.inventoryUnit.findFirst({
            where: { productId: product.id, status: "AVAILABLE" },
          });

          if (!inventoryUnit) {
            unassignedCount++;
            continue;
          }

          const newQty = Math.floor(Number(qty));

          if (inventoryUnit.quantity === newQty) {
            unchanged++;
          } else {
            await prisma.inventoryUnit.update({
              where: { id: inventoryUnit.id },
              data: { quantity: newQty, updatedAt: new Date() },
            });
            updated++;
          }
        } catch (err: any) {
          errors.push(`${sku}: ${err.message}`);
        }
      }
    } catch (err: any) {
      errors.push(err.message);
    }

    // Save sync metadata
    await saveLastSyncMeta({
      at: new Date().toISOString(),
      by: "system",
      result: {
        updated,
        unchanged,
        skipped,
        unassignedCount,
        errorCount: errors.length,
      },
    });

    return { created, updated, unchanged, skipped, unassignedCount, errors };
  },
};

// ─── Simple sync metadata storage ────────────────────────────

interface SyncMeta {
  at: string;
  by: string;
  result: {
    updated?: number;
    unchanged?: number;
    skipped?: number;
    unassignedCount?: number;
    errorCount?: number;
  };
}

// Store in a file or DB — using a simple in-memory + env approach for now
// In production you'd store this in a Settings/Meta table
let _lastSync: SyncMeta | null = null;

async function getLastSyncMeta(): Promise<SyncMeta | null> {
  return _lastSync;
}

async function saveLastSyncMeta(meta: SyncMeta): Promise<void> {
  _lastSync = meta;
}
