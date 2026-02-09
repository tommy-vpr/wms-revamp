export interface TaskCreatedPayload {
  taskId: string;
  name: string;
  priority: string;
}

export interface TaskCompletedPayload {
  taskId: string;
  result: unknown;
  duration: number;
}

export interface TaskFailedPayload {
  taskId: string;
  error: string;
  attempt: number;
}

export interface JobProgressPayload {
  jobId: string;
  taskId: string;
  progress: number;
  message?: string;
}
