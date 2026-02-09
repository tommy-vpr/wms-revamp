export interface OrderCreatedPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  itemCount: number;
  priority: string;
}

export interface OrderStatusPayload {
  orderId: string;
  orderNumber: string;
  status: string;
  previousStatus: string;
  message?: string;
}

export interface InventoryUpdatePayload {
  productId: string;
  sku: string;
  name: string;
  previousQty: number;
  newQty: number;
  reserved: number;
}
