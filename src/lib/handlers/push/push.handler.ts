import { NextResponse } from "next/server";
import { z } from "zod";
import connect from "@/lib/db";
import { getAuthContext } from "@/lib/auth-context";
import { logger } from "@/lib/logger";
import type { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";
import PushSubscription from "@/lib/models/pushSubscription";
import { clearPresence, writePresence } from "@/lib/presence";
import { vapidPublicKey } from "@/lib/push";
import { getRedis } from "@/lib/redis";

const subscriptionSchema = z.object({
  endpoint: z.url().max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(256),
  }),
});

const unsubscribeSchema = z.object({ endpoint: z.url().max(2048) });

const presenceSchema = z.object({
  focusEndsAt: z.number().int().positive().nullable().default(null),
  leaving: z.boolean().optional(),
});

async function readJson(req: AuthenticatedRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

const badRequest = (error: z.ZodError) =>
  NextResponse.json(
    { success: false, message: "البيانات المدخلة غير صحيحة", errors: error.flatten().fieldErrors },
    { status: 400 },
  );

function serverError(err: unknown, action: string) {
  logger.error({ err, action }, "push operation failed");
  return NextResponse.json({ success: false, message: "حدث خطأ ما" }, { status: 500 });
}

/** GET /api/push/config: the VAPID public key, or null when push isn't configured. */
export const pushConfigHandler = async () =>
  NextResponse.json({ success: true, publicKey: vapidPublicKey() });

/**
 * POST /api/push/subscribe: stores (or re-assigns) this browser's subscription.
 * Keyed by endpoint, so re-subscribing after login moves it to the account.
 */
export const subscribeHandler = async (req: AuthenticatedRequest) => {
  try {
    const parsed = subscriptionSchema.safeParse(await readJson(req));
    if (!parsed.success) return badRequest(parsed.error);
    const { userId, guestId } = getAuthContext(req);
    await connect();

    await PushSubscription.findOneAndUpdate(
      { endpoint: parsed.data.endpoint },
      {
        $set: {
          keys: parsed.data.keys,
          userId: userId ?? null,
          guestId: userId ? null : (guestId ?? null),
          userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
        },
      },
      { upsert: true, runValidators: true },
    );
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    return serverError(err, "subscribe");
  }
};

/** DELETE /api/push/subscribe */
export const unsubscribeHandler = async (req: AuthenticatedRequest) => {
  try {
    const parsed = unsubscribeSchema.safeParse(await readJson(req));
    if (!parsed.success) return badRequest(parsed.error);
    const { authId } = getAuthContext(req);
    await connect();
    await PushSubscription.deleteOne({ endpoint: parsed.data.endpoint, ...authId });
    return NextResponse.json({ success: true });
  } catch (err) {
    return serverError(err, "unsubscribe");
  }
};

/**
 * POST /api/presence: heartbeat from open tabs. While a tab is open it
 * delivers reminders itself, so the worker holds off on push; the focus end
 * time lets the worker respect "wait for the break" too.
 */
export const presenceHandler = async (req: AuthenticatedRequest) => {
  const parsed = presenceSchema.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(parsed.error);

  const redis = getRedis();
  if (!redis) return new NextResponse(null, { status: 204 });

  const { authId } = getAuthContext(req);
  try {
    if (parsed.data.leaving) await clearPresence(redis, authId);
    else await writePresence(redis, authId, { focusEndsAt: parsed.data.focusEndsAt });
  } catch (err) {
    // Presence is an optimisation; never fail the page over it.
    logger.warn({ err }, "presence write failed");
  }
  return new NextResponse(null, { status: 204 });
};
