import IORedis from "ioredis";
import { randomUUID } from "node:crypto";
import { env } from "@wms/config";

import type { PubSubEvent, EventType } from "@wms/types";

// ─── Dedicated Pub/Sub Connections ──────────────────────────
let _publisher: IORedis | null = null;
let _subscriber: IORedis | null = null;
let _listenerAttached = false;

function getPublisher(): IORedis {
  if (!_publisher) {
    _publisher = new IORedis(env.REDIS_URL);
  }
  return _publisher;
}

function getSubscriber(): IORedis {
  if (!_subscriber) {
    _subscriber = new IORedis(env.REDIS_URL);
  }
  return _subscriber;
}

// ─── Channel Names ──────────────────────────────────────────
export const CHANNELS = {
  TASKS: "channel:tasks",
  NOTIFICATIONS: "channel:notifications",
  SYSTEM: "channel:system",
} as const;

export type Channel = (typeof CHANNELS)[keyof typeof CHANNELS];

// ─── Event Handler Registry ─────────────────────────────────
type EventHandler<T = unknown> = (
  event: PubSubEvent<T>,
) => void | Promise<void>;
const handlers = new Map<string, Set<EventHandler>>();

// ─── Single Message Router ──────────────────────────────────
function attachMessageRouter(): void {
  if (_listenerAttached) return;
  _listenerAttached = true;

  getSubscriber().on("message", (ch, message) => {
    const channelHandlers = handlers.get(ch);
    if (!channelHandlers) return;

    try {
      const event = JSON.parse(message) as PubSubEvent;
      for (const handler of channelHandlers) {
        Promise.resolve(handler(event)).catch((err) => {
          console.error(`❌ [SUB] Handler error on ${ch}:`, err);
        });
      }
    } catch (err) {
      console.error(`❌ [SUB] Parse error on ${ch}:`, err);
    }
  });
}

// ─── Publish ────────────────────────────────────────────────
export async function publish<T>(
  channel: Channel,
  type: EventType,
  payload: T,
  correlationId?: string,
): Promise<void> {
  const cid = correlationId ?? randomUUID();

  const event: PubSubEvent<T> = {
    type,
    payload,
    timestamp: new Date().toISOString(),
    correlationId: cid,
  };

  try {
    const { prisma } = await import("@wms/db");
    await prisma.event.create({
      data: {
        type,
        payload: payload as any,
        correlationId: cid,
      },
    });
  } catch (e) {
    console.error("⚠️ Failed to persist event:", e);
  }

  const message = JSON.stringify(event);
  await getPublisher().publish(channel, message);
  console.log(`📡 [PUB] ${channel} → ${type} (${cid})`);
}

// ─── Subscribe ──────────────────────────────────────────────
export async function subscribe(
  channel: Channel,
  handler: EventHandler,
): Promise<void> {
  // Attach the single router on first subscribe call
  attachMessageRouter();

  if (!handlers.has(channel)) {
    handlers.set(channel, new Set());
    await getSubscriber().subscribe(channel);
    console.log(`👂 [SUB] Listening on ${channel}`);
  }

  handlers.get(channel)!.add(handler);
}

// ─── Unsubscribe ────────────────────────────────────────────
export async function unsubscribe(
  channel: Channel,
  handler?: EventHandler,
): Promise<void> {
  const channelHandlers = handlers.get(channel);
  if (!channelHandlers) return;

  if (handler) {
    channelHandlers.delete(handler);
  } else {
    channelHandlers.clear();
  }

  if (channelHandlers.size === 0) {
    await getSubscriber().unsubscribe(channel);
    handlers.delete(channel);
    console.log(`🔇 [SUB] Unsubscribed from ${channel}`);
  }
}

// ─── Cleanup ────────────────────────────────────────────────
export async function closePubSub(): Promise<void> {
  if (_subscriber) {
    _subscriber.removeAllListeners("message");
    await _subscriber.unsubscribe();
    _subscriber.disconnect();
    _subscriber = null;
  }
  if (_publisher) {
    _publisher.disconnect();
    _publisher = null;
  }
  handlers.clear();
  _listenerAttached = false;
  console.log("PubSub connections closed");
}
