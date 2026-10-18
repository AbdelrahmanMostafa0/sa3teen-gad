import webpush, { WebPushError } from "web-push";
import type { AuthId } from "./auth-context";
import { baseEnv } from "./env";
import { logger } from "./logger";
import PushSubscription from "./models/pushSubscription";

export interface PushPayload {
  title: string;
  body: string;
  /** Replaces an earlier notification with the same tag instead of stacking. */
  tag?: string;
  icon?: string;
  data?: { routineId?: string; eventId?: string | null; url?: string };
  /** Show Done / Snooze buttons (routine reminders). */
  actions?: boolean;
}

let configured: boolean | null = null;

export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = baseEnv();
  configured = !!(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
  if (configured) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);
  return configured;
}

export function vapidPublicKey(): string | null {
  return pushConfigured() ? baseEnv().VAPID_PUBLIC_KEY! : null;
}

export interface SendResult {
  sent: number;
  failed: number;
  pruned: number;
}

/**
 * Sends to every device the user subscribed. Subscriptions the push service
 * reports as gone (404/410) are deleted; other failures are logged and left
 * for the next reminder, since push is best-effort.
 */
export async function sendPushToUser(authId: AuthId, payload: PushPayload): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, pruned: 0 };
  if (!pushConfigured()) return result;

  const subscriptions = await PushSubscription.find(authId).lean();
  const body = JSON.stringify(payload);

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, body, {
          TTL: 15 * 60, // a reminder older than 15 minutes isn't worth showing
          urgency: "high",
        });
        result.sent++;
        await PushSubscription.updateOne({ _id: sub._id }, { $set: { lastSuccessAt: new Date() } });
      } catch (err) {
        if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
          await PushSubscription.deleteOne({ _id: sub._id });
          result.pruned++;
          return;
        }
        result.failed++;
        logger.warn({ err, endpoint: sub.endpoint.slice(0, 60) }, "push send failed");
      }
    }),
  );
  return result;
}
