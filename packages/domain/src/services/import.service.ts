import {
  productRepository,
  locationRepository,
  inventoryRepository,
} from "@wms/db";
import { prisma } from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";

export const importService = {
  // ═══════════════════════════════════════════════════════════
  // PRODUCT IMPORT (grouped — legacy)
  // ═══════════════════════════════════════════════════════════

  async importProducts(
    products: Array<{
      product: {
        sku: string;
        name: string;
        brand?: string;
        category?: string;
      };
      variants: Array<{
        sku: string;
        upc?: string;
        name: string;
        barcode?: string;
        weight?: number;
      }>;
    }>,
  ) {
    let success = 0;
    let failed = 0;
    const errors: Array<{ sku: string; error: string }> = [];

    for (const item of products) {
      for (const variant of item.variants) {
        try {
          const existing = await productRepository.findBySku(variant.sku);

          if (existing) {
            await prisma.product.update({
              where: { id: existing.id },
              data: {
                name: variant.name,
                description: item.product.brand
                  ? `${item.product.brand} - ${item.product.category || ""}`
                  : undefined,
              },
            });
          } else {
            await prisma.product.create({
              data: {
                sku: variant.sku,
                name: variant.name,
                description: item.product.brand
                  ? `${item.product.brand} - ${item.product.category || ""}`
                  : undefined,
                price: 0,
                quantity: 0,
              },
            });
          }
          success++;
        } catch (err: any) {
          failed++;
          errors.push({ sku: variant.sku, error: err.message });
        }
      }
    }

    return { success, failed, errors };
  },

  // ═══════════════════════════════════════════════════════════
  // PRODUCT IMPORT FROM CSV — each row = Product + InventoryUnit
  // ═══════════════════════════════════════════════════════════

  async importProductsFromCSV(csv: string) {
    const rows = parseCSV(csv);

    // Ensure UNASSIGNED location exists
    let defaultLocation = await prisma.location.findUnique({
      where: { name: "UNASSIGNED" },
    });
    if (!defaultLocation) {
      defaultLocation = await prisma.location.create({
        data: {
          name: "UNASSIGNED",
          type: "STORAGE",
          zone: "DEFAULT",
          isPickable: false,
        },
      });
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ sku: string; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const row = normalizeKeys(rows[i]);
      const sku = row.SKU;

      if (!sku) {
        skipped++;
        continue;
      }

      const name = row.PRODUCT || row.NAME || sku;
      const descParts = [row.CATEGORY, row.VOLUME, row.STRENGTH].filter(
        Boolean,
      );
      const description =
        descParts.length > 0 ? descParts.join(" | ") : undefined;

      try {
        const existing = await productRepository.findBySku(sku);

        if (existing) {
          await prisma.product.update({
            where: { id: existing.id },
            data: { name, description },
          });

          // Ensure InventoryUnit exists
          const hasUnit = await prisma.inventoryUnit.findFirst({
            where: { productId: existing.id },
          });
          if (!hasUnit) {
            await prisma.inventoryUnit.create({
              data: {
                productId: existing.id,
                locationId: defaultLocation.id,
                quantity: 0,
              },
            });
          }

          updated++;
        } else {
          const product = await prisma.product.create({
            data: {
              sku,
              name,
              description,
              price: 0,
              quantity: 0,
            },
          });

          // Create InventoryUnit at UNASSIGNED
          await prisma.inventoryUnit.create({
            data: {
              productId: product.id,
              locationId: defaultLocation.id,
              quantity: 0,
            },
          });

          created++;
        }
      } catch (err: any) {
        errors.push({ sku, error: err.message });
      }
    }

    return {
      success: errors.length === 0,
      created,
      updated,
      skipped,
      failed: errors.length,
      errors,
      totalRows: rows.length,
    };
  },

  // ═══════════════════════════════════════════════════════════
  // LOCATION IMPORT — moves InventoryUnits to correct locations
  // ═══════════════════════════════════════════════════════════

  async importLocationsFromCSV(csv: string) {
    const rows = parseCSV(csv);

    let locationsCreated = 0;
    let locationsExisted = 0;
    let inventoryMoved = 0;
    let inventoryExisted = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = normalizeKeys(rows[i]);
      const locationName = row.LOCATION;
      const sku = row.SKU;

      if (!locationName) {
        skipped++;
        continue;
      }

      try {
        // 1. Upsert location
        const existingLoc = await locationRepository.findByName(locationName);

        if (existingLoc) {
          locationsExisted++;
        } else {
          const zone =
            row.AISLE || row.ZONE || locationName.split("-")[1] || undefined;
          await locationRepository.create({
            name: locationName,
            zone,
            aisle: row.AISLE || undefined,
            rack: row.BAY || row.RACK || undefined,
            shelf: row.TIER || row.SHELF || undefined,
            bin: row.BIN || row.SPACE || undefined,
            pickSequence: row.PICK_SEQUENCE
              ? parseInt(row.PICK_SEQUENCE)
              : undefined,
          });
          locationsCreated++;
        }

        // 2. Move product's InventoryUnit to this location
        if (sku) {
          const product = await productRepository.findBySku(sku);
          if (!product) {
            errors.push(
              `Row ${i + 2}: SKU "${sku}" not found — import products first`,
            );
            continue;
          }

          const location = await locationRepository.findByName(locationName);
          if (!location) continue;

          // Already at this location?
          const alreadyHere = await prisma.inventoryUnit.findFirst({
            where: { productId: product.id, locationId: location.id },
          });

          if (alreadyHere) {
            inventoryExisted++;
          } else {
            // Find existing unit (at UNASSIGNED or anywhere) and move it
            const existingUnit = await prisma.inventoryUnit.findFirst({
              where: { productId: product.id },
            });

            if (existingUnit) {
              await prisma.inventoryUnit.update({
                where: { id: existingUnit.id },
                data: { locationId: location.id },
              });
              inventoryMoved++;
            } else {
              // No unit exists — create one here
              await prisma.inventoryUnit.create({
                data: {
                  productId: product.id,
                  locationId: location.id,
                  quantity: 0,
                },
              });
              inventoryMoved++;
            }
          }
        } else {
          skipped++;
        }
      } catch (err: any) {
        errors.push(`Row ${i + 2}: ${err.message}`);
      }
    }

    return {
      success: errors.length === 0,
      locationsCreated,
      locationsExisted,
      inventoryMoved,
      inventoryExisted,
      skipped,
      errors,
      totalRows: rows.length,
    };
  },

  // ═══════════════════════════════════════════════════════════
  // TEMPLATES
  // ═══════════════════════════════════════════════════════════

  getProductTemplate() {
    return `PRODUCT,UPC,SKU,NAME,CATEGORY,VOLUME,STRENGTH,SINGLE WEIGHT
Banana-Skwezed ICE-100ml-00mg,658632910879,SKWBAI100-00,Banana,Skwezed ICE,100ml,00mg,5.59oz`;
  },

  getLocationTemplate() {
    return `PRODUCT,SKU,UPC,LOCATION,WAREHOUSE,AISLE,BAY,TIER,SPACE,BIN
Banana-Skwezed ICE-100ml-00mg,SKWBAI100-00,658632910879,1-E-13-A-3-X,1,E,13,A,3,X`;
  },
};

// ─── CSV Helpers ──────────────────────────────────────────

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));

  return lines.slice(1).map((line) => {
    const values: string[] = [];
    let current = "";
    let inQuotes = false;

    for (const char of line) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        values.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim());

    const row: Record<string, string> = {};
    headers.forEach((h, i) => (row[h] = values[i]?.replace(/"/g, "") || ""));
    return row;
  });
}

function normalizeKeys(row: Record<string, string>): Record<string, string> {
  const normalized: Record<string, string> = {};
  Object.entries(row).forEach(([key, value]) => {
    normalized[key.toUpperCase().replace(/\s+/g, "_")] = value;
  });
  return normalized;
}
