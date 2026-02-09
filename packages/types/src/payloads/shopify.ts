// =============================================================================
// Shopify Webhook Payloads
// =============================================================================

/** Raw Shopify line item from webhook */
export interface ShopifyLineItem {
  id: number;
  variant_id: number | null;
  title: string;
  quantity: number;
  sku: string;
  price: string;
  name: string;
  product_id: number | null;
}

/** Raw Shopify address from webhook */
export interface ShopifyAddress {
  first_name: string;
  last_name: string;
  address1: string;
  address2: string | null;
  city: string;
  province: string;
  zip: string;
  country: string;
  country_code: string;
  phone: string | null;
}

/** Minimal shape of a Shopify order webhook payload */
export interface ShopifyOrderPayload {
  id: number;
  name: string; // "#1001"
  order_number: number;
  email: string | null;
  financial_status: string;
  fulfillment_status: string | null;
  total_price: string;
  currency: string;
  line_items: ShopifyLineItem[];
  shipping_address?: ShopifyAddress;
  billing_address?: ShopifyAddress;
  note: string | null;
  tags: string;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
  cancel_reason: string | null;
}

// =============================================================================
// Job Payloads (what gets enqueued)
// =============================================================================

export interface ShopifyOrderCreateJobData {
  shopifyOrderId: string;
  orderName: string;
  payload: ShopifyOrderPayload;
  receivedAt: string;
  idempotencyKey: string;
}

export interface ShopifyOrderUpdateJobData {
  shopifyOrderId: string;
  payload: ShopifyOrderPayload;
  receivedAt: string;
  idempotencyKey: string;
}

export interface ShopifyOrderCancelJobData {
  shopifyOrderId: string;
  payload: ShopifyOrderPayload;
  receivedAt: string;
  idempotencyKey: string;
}

// =============================================================================
// PubSub Event Payloads
// =============================================================================

export interface ShopifyWebhookReceivedPayload {
  shopifyOrderId: string;
  orderName: string;
  jobId: string;
  receivedAt: string;
}

export interface ShopifyOrderSyncedPayload {
  shopifyOrderId: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  itemCount: number;
  matchedItems: number;
  unmatchedItems: number;
}

export interface ShopifyOrderSyncFailedPayload {
  shopifyOrderId: string;
  orderName: string;
  error: string;
}
