import IORedis from "ioredis";
import { env } from "@wms/config";

let _connection: IORedis | null = null;

export function getRedisConnection(): IORedis {
  if (!_connection) {
    _connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
  }
  return _connection;
}

export function disconnectRedis(): void {
  if (_connection) {
    _connection.disconnect();
    _connection = null;
  }
}
