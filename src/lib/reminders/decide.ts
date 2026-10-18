import type { Presence } from "@/lib/presence";

/** Reminders later than this (worker was down) are logged as missed, not pushed. */
export const MISSED_AFTER_MS = 15 * 60_000;
/** A reminder held for a focus session is dropped after this long. */
export const MAX_DEFER_MS = 3 * 60 * 60_000;
/** How long an open tab gets to deliver a reminder before push takes over. */
export const TAB_GRACE_MS = 2 * 60_000;

export interface DeliveryInput {
  routine: {
    enabled: boolean;
    nextFireAt: Date | null;
    delivery: { deferDuringFocus: boolean };
  } | null;
  /** The fire time this job was scheduled for (epoch ms). */
  scheduledFor: number;
  now: number;
  /** Heartbeat from an open tab, if any. */
  presence: Presence | null;
  /** How many times this fire has been re-checked already. */
  recheck: number;
  /** Whether it was held back for a focus session. */
  deferred: boolean;
}

export type DeliveryDecision =
  | { type: "skip"; reason: "gone" | "disabled" | "stale" }
  | { type: "recheck"; at: number; deferred: boolean }
  | { type: "missed" }
  | { type: "deliver" };

/**
 * What the worker should do with a due reminder.
 *
 * The routine's `nextFireAt` is the source of truth: if it moved (a tab
 * already delivered it, the user edited the routine, snoozed…) the job is
 * stale. While a tab is open the tab delivers, so push waits a grace period
 * and only steps in if the tab didn't claim it.
 */
export function decideDelivery(input: DeliveryInput): DeliveryDecision {
  const { routine, scheduledFor, now, presence, recheck } = input;
  if (!routine) return { type: "skip", reason: "gone" };
  if (!routine.enabled) return { type: "skip", reason: "disabled" };
  if (routine.nextFireAt?.getTime() !== scheduledFor) return { type: "skip", reason: "stale" };

  const late = now - scheduledFor;
  let deferred = input.deferred;

  if (presence) {
    const focusing = presence.focusEndsAt !== null && presence.focusEndsAt > now;
    if (routine.delivery.deferDuringFocus && focusing && late < MAX_DEFER_MS) {
      // Check again once the session is over (plus the tab's grace period).
      return { type: "recheck", at: presence.focusEndsAt! + TAB_GRACE_MS, deferred: true };
    }
    if (recheck === 0) return { type: "recheck", at: now + TAB_GRACE_MS, deferred };
    // The tab had its chance and didn't claim it: deliver by push.
    deferred = true;
  }

  if (late > (deferred ? MAX_DEFER_MS : MISSED_AFTER_MS)) return { type: "missed" };
  return { type: "deliver" };
}
