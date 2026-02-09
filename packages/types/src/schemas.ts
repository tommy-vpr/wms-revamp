import { z } from "zod";

export const CreateTaskSchema = z.object({
  name: z.string().min(1),
  payload: z.record(z.unknown()).optional(),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
});

export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const JobStatusSchema = z.enum([
  "pending",
  "processing",
  "completed",
  "failed",
  "retrying",
]);

export type JobStatus = z.infer<typeof JobStatusSchema>;
