import { Queue, Worker, QueueEvents } from "bullmq";
import IORedis from "ioredis";
import { messagesByRoom, statsByRoom } from "./store.js";

const connection = new IORedis({
  maxRetriesPerRequest: null
});

export const analyticsQueue = new Queue("analytics", { connection });
export const analyticsEvents = new QueueEvents("analytics", {
  connection
});

new Worker(
  "analytics",
  async (job) => {
    const { roomId } = job.data;
    const now = Date.now();

    const messages = messagesByRoom.get(roomId) || [];

    // sliding window 60s
    const recent = messages.filter(
      (m) => now - m.timestamp <= 60000
    );

    const users = new Set(recent.map((m) => m.username));

    const stats = {
      messagesPerMinute: recent.length,
      activeUsers: users.size
    };

    statsByRoom.set(roomId, stats);

    return { roomId, stats };
  },
  { connection }
);