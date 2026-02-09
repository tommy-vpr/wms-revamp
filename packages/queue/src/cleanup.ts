import { getAllQueues } from "./factory.js";
import { disconnectRedis } from "./connection.js";

export async function closeQueues(): Promise<void> {
  const queues = getAllQueues();
  for (const [name, queue] of queues) {
    await queue.close();
    console.log(`Queue ${name} closed`);
  }
  queues.clear();
  disconnectRedis();
}
