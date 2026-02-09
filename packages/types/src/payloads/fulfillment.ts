export interface CreateOrderPayload {
  customerName: string;
  customerEmail?: string;
  priority?: "low" | "normal" | "high" | "critical";
  lines: {
    productId: string;
    quantity: number;
  }[];
}

export interface PickListItem {
  id: string;
  productId: string;
  sku: string;
  name: string;
  location: string;
  quantity: number;
  picked: boolean;
  pickedAt: string | null;
}

export interface PickListDetail {
  id: string;
  orderId: string;
  orderNumber: string;
  status: string;
  items: PickListItem[];
  startedAt: string | null;
  completedAt: string | null;
}

export interface PackingDetail {
  id: string;
  orderId: string;
  orderNumber: string;
  status: string;
  weight: number | null;
  notes: string | null;
  items: {
    sku: string;
    name: string;
    quantity: number;
  }[];
  startedAt: string | null;
  completedAt: string | null;
}
