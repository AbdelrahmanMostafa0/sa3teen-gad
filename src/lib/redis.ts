import Redis from "ioredis";
import { logger } from "./logger";

let client: Redis | null = null;

/**
 * Shared Redis client for request-path features (rate limiting, presence).
 * Returns null when REDIS_URL isn't set so those features can degrade.
 */
export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!client) {
    client = new Redis(url, {
      maxRetriesPerRequest: 1,
      // Queue commands while the first connection is opening, but give up
      // fast so a dead Redis fails open instead of stalling requests.
      enableOfflineQueue: true,
      commandTimeout: 500,
    });
    client.on("error", (err) => logger.warn({ err }, "redis connection error"));
  }
  return client;
}
