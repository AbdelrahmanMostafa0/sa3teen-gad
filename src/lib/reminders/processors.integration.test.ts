/**
 * Worker processors against a real MongoDB (runs when MONGODB_TEST_URI is set).
 * BullMQ, Redis and the push service are replaced by in-memory fakes.
 */
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/geocode", () => ({
  geocodeCity: vi.fn(async () => ({ latitude: 30.0444, longitude: 31.2357 })),
}));

import connect from "@/lib/db";
import type { AuthId } from "@/lib/auth-context";
import { recordFire, loadScheduleContext } from "@/lib/handlers/routines/routines.service";
import PushSubscription from "@/lib/models/pushSubscription";
import Routine from "@/lib/models/routine";
import RoutineEvent from "@/lib/models/routineEvent";
import Settings from "@/lib/models/settings";
import type { Presence } from "@/lib/presence";
import { MISSED_AFTER_MS, TAB_GRACE_MS } from "./decide";
import {
  PENDING_EXPIRY_MS,
  deliverJobId,
  deliverReminder,
  runMaintenance,
  scanDueRoutines,
  type DeliverJob,
  type ProcessorDeps,
} from "./processors";

const TEST_URI = process.env.MONGODB_TEST_URI;

// Monday 2026-01-05 10:00 Cairo
const T = Date.parse("2026-01-05T10:00:00+02:00");

function fakeDeps(overrides: Partial<ProcessorDeps> = {}) {
  const enqueued: { job: DeliverJob; at: number; jobId: string }[] = [];
  const presence = new Map<string, Presence>();
  const deps: ProcessorDeps & { enqueued: typeof enqueued; presence: typeof presence } = {
    pushEnabled: true,
    enqueued,
    presence,
    enqueueDeliver: async (job, at, jobId) => {
      enqueued.push({ job, at, jobId });
    },
    getPresence: async (authId: AuthId) =>
      presence.get("guestId" in authId ? authId.guestId : authId.userId) ?? null,
    sendPush: vi.fn(async () => ({ sent: 1, failed: 0, pruned: 0 })),
    now: () => T,
    ...overrides,
  };
  return deps;
}

async function setupGuest({ subscribed = true } = {}) {
  const guestId = randomUUID();
  await Settings.create({ guestId, timezone: "Africa/Cairo", routinesSeededAt: new Date() });
  if (subscribed) {
    await PushSubscription.create({
      guestId,
      endpoint: `https://push.example/${guestId}`,
      keys: { p256dh: "p", auth: "a" },
    });
  }
  const routine = await Routine.create({
    guestId,
    title: "Water",
    icon: "💧",
    kind: "water",
    schedule: { type: "times", times: ["10:00", "14:00"], days: [] },
    nextFireAt: new Date(T),
  });
  return { guestId, routine };
}

const jobFor = (routineId: string, overrides: Partial<DeliverJob> = {}): DeliverJob => ({
  routineId,
  scheduledFor: T,
  recheck: 0,
  deferred: false,
  ...overrides,
});

describe.skipIf(!TEST_URI)("reminder processors", () => {
  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_URI;
    process.env.MONGODB_DB = `sa3teen-gad-worker-test-${process.pid}`;
    await connect();
    await mongoose.connection.dropDatabase();
    await Promise.all([Routine.syncIndexes(), RoutineEvent.syncIndexes(), Settings.syncIndexes()]);
  });

  beforeEach(async () => {
    await Promise.all([
      Routine.deleteMany({}),
      RoutineEvent.deleteMany({}),
      PushSubscription.deleteMany({}),
      Settings.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe("scan", () => {
    it("schedules due routines of subscribed users only", async () => {
      const { routine } = await setupGuest();
      const unsubscribed = await setupGuest({ subscribed: false });
      const { routine: later } = await setupGuest();
      later.nextFireAt = new Date(T + 10 * 60_000); // outside the lookahead
      await later.save();

      const deps = fakeDeps({ now: () => T - 30_000 });
      expect(await scanDueRoutines(deps)).toBe(1);
      expect(deps.enqueued).toEqual([
        {
          job: jobFor(String(routine._id)),
          at: T,
          jobId: deliverJobId(jobFor(String(routine._id))),
        },
      ]);
      expect(deps.enqueued[0].jobId).not.toContain(":");
      expect(deps.enqueued.some((e) => e.job.routineId === String(unsubscribed.routine._id))).toBe(
        false,
      );
    });

    it("does nothing when push isn't configured", async () => {
      await setupGuest();
      const deps = fakeDeps({ pushEnabled: false });
      expect(await scanDueRoutines(deps)).toBe(0);
    });
  });

  describe("deliver", () => {
    it("claims the fire, advances the routine and pushes with the event id", async () => {
      const { routine } = await setupGuest();
      const deps = fakeDeps();

      expect(await deliverReminder(deps, jobFor(String(routine._id)))).toBe("deliver");

      const event = await RoutineEvent.findOne({ routineId: routine._id }).lean();
      expect(event).toMatchObject({ status: "pending", scheduledFor: new Date(T) });
      const updated = await Routine.findById(routine._id).lean();
      expect(updated?.nextFireAt).toEqual(new Date(Date.parse("2026-01-05T14:00:00+02:00")));

      expect(deps.sendPush).toHaveBeenCalledWith(
        { guestId: routine.guestId },
        expect.objectContaining({
          title: "💧 Water",
          actions: true,
          data: expect.objectContaining({ eventId: String(event!._id) }),
        }),
      );

      // Re-running the same job (retry, duplicate) is a no-op
      expect(await deliverReminder(deps, jobFor(String(routine._id)))).toBe("skip");
      expect(deps.sendPush).toHaveBeenCalledTimes(1);
    });

    it("stands down when an open tab already delivered it", async () => {
      const { routine } = await setupGuest();
      const { ctx } = await loadScheduleContext({ guestId: routine.guestId! });
      await recordFire(routine, new Date(T), "pending", ctx, new Date(T)); // the tab

      const deps = fakeDeps();
      expect(await deliverReminder(deps, jobFor(String(routine._id)))).toBe("skip");
      expect(deps.sendPush).not.toHaveBeenCalled();
    });

    it("gives an open tab a grace period, then pushes if it didn't claim", async () => {
      const { routine, guestId } = await setupGuest();
      const deps = fakeDeps();
      deps.presence.set(guestId, { focusEndsAt: null });

      expect(await deliverReminder(deps, jobFor(String(routine._id)))).toBe("recheck");
      const recheck = deps.enqueued[0];
      expect(recheck.at).toBe(T + TAB_GRACE_MS);
      expect(recheck.jobId).toBe(`deliver-${routine._id}-${T}-r1`);
      expect(deps.sendPush).not.toHaveBeenCalled();

      const later = fakeDeps({ now: () => T + TAB_GRACE_MS, sendPush: deps.sendPush });
      later.presence.set(guestId, { focusEndsAt: null });
      expect(await deliverReminder(later, recheck.job)).toBe("deliver");
      expect(deps.sendPush).toHaveBeenCalledTimes(1);
    });

    it("logs a reminder the worker was too late for as missed, without pushing", async () => {
      const { routine } = await setupGuest();
      const deps = fakeDeps({ now: () => T + MISSED_AFTER_MS + 60_000 });

      expect(await deliverReminder(deps, jobFor(String(routine._id)))).toBe("missed");
      expect(await RoutineEvent.findOne({ routineId: routine._id }).lean()).toMatchObject({
        status: "missed",
      });
      expect(deps.sendPush).not.toHaveBeenCalled();
    });

    it("skips routines that were deleted or disabled", async () => {
      const { routine } = await setupGuest();
      routine.enabled = false;
      await routine.save();
      expect(await deliverReminder(fakeDeps(), jobFor(String(routine._id)))).toBe("skip");
      expect(
        await deliverReminder(fakeDeps(), jobFor(new mongoose.Types.ObjectId().toString())),
      ).toBe("skip");
    });
  });

  describe("maintenance", () => {
    it("reschedules stuck routines and closes stale unanswered reminders", async () => {
      const { routine } = await setupGuest();
      routine.nextFireAt = null;
      await routine.save();
      const stale = await RoutineEvent.create({
        routineId: routine._id,
        guestId: routine.guestId,
        status: "pending",
        scheduledFor: new Date(T - PENDING_EXPIRY_MS - 60_000),
        firedAt: new Date(T - PENDING_EXPIRY_MS - 60_000),
        localDate: "2026-01-05",
      });

      const result = await runMaintenance(fakeDeps());
      expect(result).toEqual({ refreshed: 1, expired: 1 });
      expect((await Routine.findById(routine._id).lean())?.nextFireAt).toEqual(
        new Date(Date.parse("2026-01-05T14:00:00+02:00")),
      );
      expect((await RoutineEvent.findById(stale._id).lean())?.status).toBe("missed");
    });
  });
});
