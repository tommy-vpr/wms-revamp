import { importService, inventoryPlannerService } from "@wms/domain";
import { publish, CHANNELS } from "@wms/pubsub";
import type { Job } from "bullmq";

interface ProductImportJob {
  type: "product-import";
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
}

interface LocationImportJob {
  type: "location-import";
  csv: string;
}

type ImportJob = ProductImportJob | LocationImportJob;

export async function processImport(job: Job<ImportJob>) {
  const { type } = job.data;

  console.log(`\n📦 Processing ${type}`);

  try {
    if (type === "product-import") {
      const data = job.data as ProductImportJob;
      await job.updateProgress(10);

      const result = await importService.importProducts(data.products);

      await job.updateProgress(100);

      await publish(CHANNELS.TASKS, "inventory:updated", {
        type: "product-import",
        success: result.success,
        failed: result.failed,
      });

      console.log(
        `  ✅ Products imported: ${result.success} success, ${result.failed} failed`,
      );
      return result;
    }

    if (type === "location-import") {
      const data = job.data as LocationImportJob;
      await job.updateProgress(10);

      const result = await importService.importLocationsFromCSV(data.csv);

      await job.updateProgress(100);

      await publish(CHANNELS.TASKS, "inventory:updated", {
        type: "location-import",
        locationsCreated: result.locationsCreated,
        inventoryCreated: result.inventoryCreated,
      });

      console.log(
        `  ✅ Locations imported: ${result.locationsCreated} created, ${result.inventoryCreated} inventory linked`,
      );
      return result;
    }

    if (type === "inventory-planner-sync") {
      await job.updateProgress(10);
      const result = await inventoryPlannerService.runSync();
      await job.updateProgress(100);
      console.log(
        `  ✅ IP Sync: ${result.updated} updated, ${result.unchanged} unchanged`,
      );
      return result;
    }

    throw new Error(`Unknown import type: ${type}`);
  } catch (error: any) {
    console.error(`❌ ${type} failed:`, error.message);
    throw error;
  }
}
