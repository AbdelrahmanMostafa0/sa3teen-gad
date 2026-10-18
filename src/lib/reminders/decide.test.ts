import { describe, expect, it } from "vitest";
import {
  MAX_DEFER_MS,
  MISSED_AFTER_MS,
  TAB_GRACE_MS,
  decideDelivery,
  type DeliveryInput,
} from "./decide";

const T = Date.parse("2026-01-05T10:00:00Z");

function input(overrides: Partial<DeliveryInput> = {}): DeliveryInput {
  return {
    routine: { enabled: true, nextFireAt: new Date(T), delivery: { deferDuringFocus: false } },
    scheduledFor: T,
    now: T,
    presence: null,
    recheck: 0,
    deferred: false,
    ...overrides,
  };
}

describe("decideDelivery", () => {
  it("delivers a due reminder when no tab is open", () => {
    expect(decideDelivery(input())).toEqual({ type: "deliver" });
  });

  it("skips deleted, disabled and stale routines", () => {
    expect(decideDelivery(input({ routine: null }))).toEqual({ type: "skip", reason: "gone" });
    expect(
      decideDelivery(
        input({ routine: { enabled: false, nextFireAt: new Date(T), delivery: { deferDuringFocus: false } } }),
      ),
    ).toEqual({ type: "skip", reason: "disabled" });
    // A tab already delivered it, so nextFireAt moved on
    expect(
      decideDelivery(
        input({
          routine: { enabled: true, nextFireAt: new Date(T + 30 * 60_000), delivery: { deferDuringFocus: false } },
        }),
      ),
    ).toEqual({ type: "skip", reason: "stale" });
  });

  it("logs reminders that are far too late as missed", () => {
    expect(decideDelivery(input({ now: T + MISSED_AFTER_MS + 1 }))).toEqual({ type: "missed" });
    expect(decideDelivery(input({ now: T + MISSED_AFTER_MS - 1 }))).toEqual({ type: "deliver" });
  });

  it("gives an open tab a grace period first", () => {
    expect(decideDelivery(input({ presence: { focusEndsAt: null } }))).toEqual({
      type: "recheck",
      at: T + TAB_GRACE_MS,
      deferred: false,
    });
  });

  it("pushes anyway if the tab didn't claim it within the grace period", () => {
    const d = decideDelivery(
      input({ presence: { focusEndsAt: null }, recheck: 1, now: T + TAB_GRACE_MS }),
    );
    expect(d).toEqual({ type: "deliver" });
  });

  it("waits for the focus session to end when the routine asks to", () => {
    const routine = { enabled: true, nextFireAt: new Date(T), delivery: { deferDuringFocus: true } };
    const focusEndsAt = T + 20 * 60_000;
    expect(decideDelivery(input({ routine, presence: { focusEndsAt } }))).toEqual({
      type: "recheck",
      at: focusEndsAt + TAB_GRACE_MS,
      deferred: true,
    });
  });

  it("doesn't wait for focus when the routine doesn't ask to", () => {
    const d = decideDelivery(input({ presence: { focusEndsAt: T + 20 * 60_000 } }));
    expect(d).toEqual({ type: "recheck", at: T + TAB_GRACE_MS, deferred: false });
  });

  it("delivers a deferred reminder after the session even though it's late", () => {
    const d = decideDelivery(
      input({ now: T + 25 * 60_000, deferred: true, recheck: 1 }),
    );
    expect(d).toEqual({ type: "deliver" });
  });

  it("drops a deferred reminder after the maximum hold", () => {
    expect(decideDelivery(input({ now: T + MAX_DEFER_MS + 1, deferred: true, recheck: 3 }))).toEqual({
      type: "missed",
    });
  });
});
