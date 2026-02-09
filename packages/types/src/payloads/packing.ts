export interface PackingPayload {
  packingTaskId: string;
  orderNumber: string;
  status: string;
  weight?: number;
  dimensions?: { length: number; width: number; height: number };
}
