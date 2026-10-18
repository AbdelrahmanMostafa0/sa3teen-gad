import { NextRequest, NextResponse } from "next/server";
import {
  clientIp,
  createMemoryRateLimiter,
  createRedisRateLimiter,
  withFailOpen,
  type RateLimiter,
} from "@/lib/rate-limit";
import { getRedis } from "@/lib/redis";

const RATE_LIMIT = 100;
const WINDOW = 30_000; // 30 seconds

let limiter: RateLimiter | null = null;

function getLimiter(): RateLimiter {
  if (!limiter) {
    const redis = getRedis();
    const options = { limit: RATE_LIMIT, windowMs: WINDOW };
    limiter = redis
      ? withFailOpen(createRedisRateLimiter(redis, options))
      : createMemoryRateLimiter(options);
  }
  return limiter;
}

export default async function proxy(req: NextRequest) {
  const { allowed, remaining, resetMs } = await getLimiter().limit(
    clientIp(req.headers),
  );

  if (!allowed) {
    return NextResponse.json(
      { message: "Too Many Requests", status: 429, success: false },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(resetMs / 1000)) },
      },
    );
  }

  const res = NextResponse.next();
  if (remaining >= 0) {
    res.headers.set("X-RateLimit-Limit", String(RATE_LIMIT));
    res.headers.set("X-RateLimit-Remaining", String(remaining));
  }
  return res;
}

export const config = {
  matcher: "/api/:path*",
};
