export interface PickListGeneratedPayload {
  pickListId: string;
  orderId: string;
  orderNumber: string;
  itemCount: number;
  items: { sku: string; name: string; quantity: number; location: string }[];
}

export interface PickItemPayload {
  pickListId: string;
  orderNumber: string;
  sku: string;
  name: string;
  quantity: number;
  location: string;
  progress: number;
}
