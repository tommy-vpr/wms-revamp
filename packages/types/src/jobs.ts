export interface TaskJobData {
  taskId: string;
  type: string;
  orderId: string;
  orderNumber?: string;
  waveId?: string;
}

export interface WaveJobData {
  waveId: string;
  orderIds: string[];
  count: number;
}

export interface NotificationJobData {
  type: string;
  payload: Record<string, unknown>;
}

export interface PickingJobData {
  orderId: string;
  pickListId: string;
  orderNumber: string;
}

export interface PackingJobData {
  orderId: string;
  packingTaskId: string;
  orderNumber: string;
}

export interface ShopifyJobData {
  shopifyOrderId: string;
  orderName: string;
  payload: Record<string, unknown>;
  receivedAt: string;
  idempotencyKey: string;
}
