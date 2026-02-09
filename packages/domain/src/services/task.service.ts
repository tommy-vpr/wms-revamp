import { randomUUID } from "node:crypto";
import { taskRepository, eventRepository } from "@wms/db";
import { getQueue, QUEUE_NAMES } from "@wms/queue";
import { publish, CHANNELS } from "@wms/pubsub";
import type { CreateTaskInput, TaskCreatedPayload } from "@wms/types";

const PRIORITY_MAP = {
  critical: 1,
  high: 2,
  normal: 3,
  low: 4,
} as const;

export const taskService = {
  async create(input: CreateTaskInput) {
    const correlationId = randomUUID();

    // 1. Persist to database
    const task = await taskRepository.create({
      name: input.name,
      priority: input.priority,
      payload: (input.payload as any) ?? undefined,
    });

    // 2. Enqueue for background processing
    const queue = getQueue(QUEUE_NAMES.TASKS);
    await queue.add(
      `process-task:${task.id}`,
      {
        taskId: task.id,
        name: task.name,
        payload: task.payload,
      },
      {
        priority: PRIORITY_MAP[input.priority],
        jobId: `task-${task.id}`,
      },
    );

    // 3. Publish event
    await publish<TaskCreatedPayload>(
      CHANNELS.TASKS,
      "task:created",
      {
        taskId: task.id,
        name: task.name,
        priority: task.priority,
      },
      correlationId,
    );

    // 4. Store event for audit trail
    await eventRepository.create({
      type: "task:created",
      payload: { taskId: task.id, name: task.name },
      correlationId,
    });

    return { task, correlationId };
  },

  async getById(id: string) {
    return taskRepository.findById(id);
  },

  async list(status?: string) {
    return taskRepository.findMany(status ? { status } : undefined);
  },

  async getEvents(correlationId: string) {
    return eventRepository.findByCorrelationId(correlationId);
  },
};
