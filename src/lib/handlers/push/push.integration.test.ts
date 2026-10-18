/**
 * Push + presence APIs against real MongoDB (MONGODB_TEST_URI) and, for the
 * presence tests, real Redis (REDIS_TEST_URL). The push service is mocked.
 */
import { randomUUID } from "node:crypto";
import Redis from "ioredis";
import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const sendNotification = vi.hoisted(() => vi.fn());
vi.mock("web-push", async (importOriginal) => {
  // web-push is CommonJS; its types don't model the default export
  const actual = (await importOriginal()) as Record<string, unknown> & {
    default: Record<string, unknown>;
  };
  return {
    ...actual,
    default: { ...actual.default, sendNotification, setVapidDetails: vi.fn() },
  };
});

import { WebPushError } from "web-push";
import { POST as presence } from "@/app/api/presence/route";
import { GET as pushConfig } from "@/app/api/push/config/route";
import { DELETE as unsubscribe, POST as subscribe } from "@/app/api/push/subscribe/route";
import connect from "@/lib/db";
import PushSubscription from "@/lib/models/pushSubscription";
import { presenceKey } from "@/lib/presence";
import { sendPushToUser } from "@/lib/push";

const TEST_URI = process.env.MONGODB_TEST_URI;
const REDIS_URL = process.env.REDIS_TEST_URL;

function request(method: string, path: string, guestId: string, body?: unknown) {
  return new NextRequest(new URL(path, "http://localhost"), {
    method,
    headers: { cookie: `guestId=${guestId}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const subscription = (id = randomUUID()) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
  expirationTime: null,
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
});

describe.skipIf(!TEST_URI)("push API", () => {
  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_URI;
    process.env.MONGODB_DB = `sa3teen-gad-push-test-${process.pid}`;
    process.env.JWT_SECRET ??= "integration-test-secret-value";
    process.env.VAPID_PUBLIC_KEY = "BPublicKeyForTests";
    process.env.VAPID_PRIVATE_KEY = "privateKeyForTests";
    await connect();
    await mongoose.connection.dropDatabase();
    await PushSubscription.syncIndexes();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("exposes the VAPID public key", async () => {
    const res = await pushConfig();
    expect(await res.json()).toMatchObject({ publicKey: "BPublicKeyForTests" });
  });

  it("validates subscriptions", async () => {
    const res = await subscribe(
      request("POST", "/api/push/subscribe", randomUUID(), { endpoint: "nope", keys: {} }),
    );
    expect(res.status).toBe(400);
  });

  it("stores a subscription and moves it when the browser changes owner", async () => {
    const sub = subscription();
    const first = randomUUID();
    expect((await subscribe(request("POST", "/api/push/subscribe", first, sub))).status).toBe(201);
    // Re-sync on the next visit is idempotent
    await subscribe(request("POST", "/api/push/subscribe", first, sub));
    expect(await PushSubscription.countDocuments({ endpoint: sub.endpoint })).toBe(1);

    const second = randomUUID();
    await subscribe(request("POST", "/api/push/subscribe", second, sub));
    const stored = await PushSubscription.findOne({ endpoint: sub.endpoint }).lean();
    expect(stored?.guestId).toBe(second);
  });

  it("only lets the owner unsubscribe", async () => {
    const sub = subscription();
    const owner = randomUUID();
    await subscribe(request("POST", "/api/push/subscribe", owner, sub));

    await unsubscribe(
      request("DELETE", "/api/push/subscribe", randomUUID(), { endpoint: sub.endpoint }),
    );
    expect(await PushSubscription.countDocuments({ endpoint: sub.endpoint })).toBe(1);

    await unsubscribe(request("DELETE", "/api/push/subscribe", owner, { endpoint: sub.endpoint }));
    expect(await PushSubscription.countDocuments({ endpoint: sub.endpoint })).toBe(0);
  });

  it("prunes subscriptions the push service says are gone", async () => {
    const guestId = randomUUID();
    const alive = subscription();
    const gone = subscription();
    const flaky = subscription();
    for (const s of [alive, gone, flaky]) {
      await subscribe(request("POST", "/api/push/subscribe", guestId, s));
    }

    sendNotification.mockImplementation(async ({ endpoint }: { endpoint: string }) => {
      if (endpoint === gone.endpoint) {
        throw new WebPushError("Gone", 410, {}, "", endpoint);
      }
      if (endpoint === flaky.endpoint) {
        throw new WebPushError("Server error", 503, {}, "", endpoint);
      }
      return { statusCode: 201 };
    });

    const result = await sendPushToUser({ guestId }, { title: "t", body: "b" });
    expect(result).toEqual({ sent: 1, failed: 1, pruned: 1 });
    const left = await PushSubscription.find({ guestId }).lean();
    expect(left.map((s) => s.endpoint).sort()).toEqual([alive.endpoint, flaky.endpoint].sort());
    expect(left.find((s) => s.endpoint === alive.endpoint)?.lastSuccessAt).not.toBeNull();
  });

  it("accepts presence pings without Redis", async () => {
    const saved = process.env.REDIS_URL;
    delete process.env.REDIS_URL;
    const res = await presence(request("POST", "/api/presence", randomUUID(), { focusEndsAt: null }));
    expect(res.status).toBe(204);
    if (saved) process.env.REDIS_URL = saved;
  });

  describe.skipIf(!REDIS_URL)("with Redis", () => {
    let redis: Redis;
    beforeAll(() => {
      process.env.REDIS_URL = REDIS_URL;
      redis = new Redis(REDIS_URL!);
    });
    afterAll(() => redis.quit());

    it("records presence with a TTL and clears it on leave", async () => {
      const guestId = randomUUID();
      const key = presenceKey({ guestId });
      const focusEndsAt = Date.now() + 25 * 60_000;

      await presence(request("POST", "/api/presence", guestId, { focusEndsAt }));
      expect(JSON.parse((await redis.get(key))!)).toEqual({ focusEndsAt });
      const ttl = await redis.ttl(key);
      expect(ttl).toBeGreaterThan(60);
      expect(ttl).toBeLessThanOrEqual(90);

      await presence(request("POST", "/api/presence", guestId, { leaving: true }));
      expect(await redis.exists(key)).toBe(0);
    });
  });
});
