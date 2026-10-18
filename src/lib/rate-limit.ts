import Redis from "ioredis";
import { logger } from "./logger";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

export interface RateLimiter {
  limit(key: string): Promise<RateLimitResult>;
}

interface Options {
  limit: number;
  windowMs: number;
}

// Sliding window over a sorted set: one member per request, scored by
// timestamp. Runs atomically so concurrent instances share one budget.
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
local reset = window
if oldest[2] then reset = tonumber(oldest[2]) + window - now end

if count >= limit then
  return {0, 0, reset}
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, limit - count - 1, reset}
`;

export function createRedisRateLimiter(
  redis: Redis,
  { limit, windowMs }: Options,
): RateLimiter {
  return {
    async limit(key) {
      const now = Date.now();
      const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      const [allowed, remaining, resetMs] = (await redis.eval(
        SLIDING_WINDOW_LUA,
        1,
        `ratelimit:${key}`,
        now,
        windowMs,
        limit,
        member,
      )) as [number, number, number];
      return { allowed: allowed === 1, remaining, resetMs };
    },
  };
}

// Per-instance fallback for local dev without Redis. Prunes idle keys so
// the map can't grow without bound.
export function createMemoryRateLimiter({
  limit,
  windowMs,
}: Options): RateLimiter {
  const hits = new Map<string, number[]>();
  let lastSweep = Date.now();

  return {
    async limit(key) {
      const now = Date.now();

      if (now - lastSweep > windowMs) {
        for (const [k, ts] of hits) {
          if (!ts.length || now - ts[ts.length - 1] >= windowMs) hits.delete(k);
        }
        lastSweep = now;
      }

      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      const resetMs = recent.length ? recent[0] + windowMs - now : windowMs;

      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, remaining: 0, resetMs };
      }

      recent.push(now);
      hits.set(key, recent);
      return { allowed: true, remaining: limit - recent.length, resetMs };
    },
  };
}

// Fails open: a Redis outage shouldn't take the whole API down.
export function withFailOpen(limiter: RateLimiter): RateLimiter {
  return {
    async limit(key) {
      try {
        return await limiter.limit(key);
      } catch (err) {
        logger.warn({ err }, "rate limiter unavailable, allowing request");
        return { allowed: true, remaining: -1, resetMs: 0 };
      }
    },
  };
}

let redisClient: Redis | null = null;

export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!redisClient) {
    redisClient = new Redis(url, {
      maxRetriesPerRequest: 1,
      // Queue commands while the first connection is opening, but give up
      // fast so a dead Redis fails open instead of stalling requests.
      enableOfflineQueue: true,
      commandTimeout: 500,
    });
    redisClient.on("error", (err) =>
      logger.warn({ err }, "redis connection error"),
    );
  }
  return redisClient;
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}
