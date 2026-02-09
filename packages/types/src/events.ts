import { z } from "zod";

export const EventTypeSchema = z.enum([
  "task:created",
  "task:started",
  "task:completed",
  "task:failed",
  "job:progress",
  "notification:send",
  "order:created",
  "order:processing",
  "order:picked",
  "order:packed",
  "order:shipped",
  "order:completed",
  "inventory:updated",
  "picklist:generated",
  "picklist:item_picked",
  "picklist:completed",
  "packing:started",
  "packing:item_verified",
  "packing:completed",
  "shipping:label_created",
  "wave:created",
  "wave:started",
  "wave:dispatched",
  "wave:order_completed",
  "wave:completed",
  "wave:failed",
  "fulfillment:pick_started",
  "fulfillment:pick_completed",
  "fulfillment:pack_started",
  "fulfillment:pack_completed",
  "shopify:webhook_received",
  "shopify:order_synced",
  "shopify:order_updated",
  "shopify:order_cancelled",
  "shopify:sync_failed",
]);

export type EventType = z.infer<typeof EventTypeSchema>;

export interface PubSubEvent<T = unknown> {
  type: EventType;
  payload: T;
  timestamp: string;
  correlationId: string;
}
