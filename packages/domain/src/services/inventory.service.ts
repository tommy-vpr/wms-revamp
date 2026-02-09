import {
  inventoryRepository,
  locationRepository,
  productRepository,
} from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";

export const inventoryService = {
  // ─── Queries ──────────────────────────────────────────────

  async findMany(params: {
    skip?: number;
    take?: number;
    status?: string;
    zone?: string;
    search?: string;
  }) {
    const [inventory, total] = await inventoryRepository.findMany(params);
    return { inventory, total };
  },

  async findById(id: string) {
    return inventoryRepository.findById(id);
  },

  async getStats() {
    return inventoryRepository.getStats();
  },

  // ─── Actions ──────────────────────────────────────────────

  async adjustQuantity(id: string, newQuantity: number, reason: string) {
    const unit = await inventoryRepository.findById(id);
    if (!unit) throw new Error("Inventory unit not found");

    const previousQty = unit.quantity;
    const updated = await inventoryRepository.updateQuantity(id, newQuantity);

    await publish(CHANNELS.TASKS, "inventory:updated", {
      inventoryUnitId: id,
      productId: unit.productId,
      sku: unit.product.sku,
      previousQty,
      newQty: newQuantity,
      reason,
    });

    return updated;
  },

  async moveInventory(id: string, newLocationId: string, quantity?: number) {
    const unit = await inventoryRepository.findById(id);
    if (!unit) throw new Error("Inventory unit not found");

    const location = await locationRepository.findById(newLocationId);
    if (!location) throw new Error("Location not found");

    if (quantity && quantity < unit.quantity) {
      return inventoryRepository.splitAndMove(id, newLocationId, quantity);
    }

    return inventoryRepository.moveLocation(id, newLocationId);
  },

  async markDamaged(id: string, quantity?: number, reason?: string) {
    const unit = await inventoryRepository.findById(id);
    if (!unit) throw new Error("Inventory unit not found");

    const result = await inventoryRepository.markDamaged(id, quantity);

    await publish(CHANNELS.TASKS, "inventory:updated", {
      inventoryUnitId: id,
      productId: unit.productId,
      sku: unit.product.sku,
      status: "DAMAGED",
      reason,
    });

    return result;
  },

  // ─── Locations ────────────────────────────────────────────

  async getLocations(active?: boolean) {
    return locationRepository.findAll(active);
  },

  async getLocationById(id: string) {
    return locationRepository.findById(id);
  },
};
