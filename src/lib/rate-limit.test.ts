import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clientIp,
  createMemoryRateLimiter,
  withFailOpen,
  type RateLimiter,
} from "./rate-limit";

describe("createMemoryRateLimiter", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("allows up to the limit and then blocks", async () => {
    const limiter = createMemoryRateLimiter({ limit: 3, windowMs: 1000 });
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await limiter.limit("ip"));

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[2].remaining).toBe(0);
  });

  it("frees capacity as the window slides", async () => {
    const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 1000 });
    await limiter.limit("ip");
    vi.advanceTimersByTime(600);
    await limiter.limit("ip");
    expect((await limiter.limit("ip")).allowed).toBe(false);

    // First hit is now outside the window
    vi.advanceTimersByTime(500);
    expect((await limiter.limit("ip")).allowed).toBe(true);
  });

  it("tracks keys independently", async () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1000 });
    expect((await limiter.limit("a")).allowed).toBe(true);
    expect((await limiter.limit("b")).allowed).toBe(true);
    expect((await limiter.limit("a")).allowed).toBe(false);
  });
});

describe("withFailOpen", () => {
  it("allows the request when the backing store throws", async () => {
    const broken: RateLimiter = {
      limit: () => Promise.reject(new Error("redis down")),
    };
    expect((await withFailOpen(broken).limit("ip")).allowed).toBe(true);
  });
});

describe("clientIp", () => {
  it("uses the first x-forwarded-for hop", () => {
    const h = new Headers({ "x-forwarded-for": "1.1.1.1, 10.0.0.1" });
    expect(clientIp(h)).toBe("1.1.1.1");
  });

  it("falls back to x-real-ip", () => {
    expect(clientIp(new Headers({ "x-real-ip": "2.2.2.2" }))).toBe("2.2.2.2");
  });
});
