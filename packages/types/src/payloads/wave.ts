export interface WaveCreatedPayload {
  waveId: string;
  orderCount: number;
  orderIds: string[];
}

export interface WaveStartedPayload {
  waveId: string;
  orderCount: number;
}

export interface WaveDispatchedPayload {
  waveId: string;
  orderCount: number;
}

export interface WaveOrderCompletedPayload {
  waveId: string;
  orderId: string;
  completedCount: number;
  totalCount: number;
  progress: number;
}

export interface WaveCompletedPayload {
  waveId: string;
  orderCount: number;
  duration: number;
}

export interface WaveFailedPayload {
  waveId: string;
  error: string;
  completedCount: number;
  failedCount: number;
}
