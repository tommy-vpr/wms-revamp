export interface ShippingLabelPayload {
  labelId: string;
  orderId: string;
  orderNumber: string;
  carrier: string;
  service: string;
  trackingNumber: string;
  rate: number;
  estimatedDays: number;
}
