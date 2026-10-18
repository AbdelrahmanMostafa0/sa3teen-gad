/**
 * API integration tests against a real MongoDB. Runs when MONGODB_TEST_URI is
 * set (docker compose locally, a service container in CI); skipped otherwise.
 */
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/geocode", () => ({
  geocodeCity: vi.fn(async () => ({ latitude: 30.0444, longitude: 31.2357 })),
}));

import { GET as listRoutines, POST as createRoutine } from "@/app/api/routines/route";
import { DELETE as deleteRoutine, PATCH as patchRoutine } from "@/app/api/routines/[id]/route";
import { POST as createEvent } from "@/app/api/routines/[id]/events/route";
import { PATCH as respondEvent } from "@/app/api/routines/[id]/events/[eventId]/route";
import { GET as getToday } from "@/app/api/routines/today/route";
import { PUT as putSettings } from "@/app/api/user/settings/route";
import connect from "@/lib/db";
import Routine from "@/lib/models/routine";
import RoutineEvent from "@/lib/models/routineEvent";
import Settings from "@/lib/models/settings";
import type { RoutineDTO } from "@/types/routines";

const TEST_URI = process.env.MONGODB_TEST_URI;

function request(method: string, path: string, guestId: string, body?: unknown) {
  return new NextRequest(new URL(path, "http://localhost"), {
    method,
    headers: { cookie: `guestId=${guestId}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const params = <T,>(p: T) => ({ params: Promise.resolve(p) });

async function json<T = Record<string, unknown>>(res: Response) {
  return { status: res.status, body: (await res.json()) as T };
}

type ListBody = { routines: RoutineDTO[]; today: { byRoutine: Record<string, { done: number }> } };

const list = async (guestId: string) =>
  json<ListBody>(await listRoutines(request("GET", "/api/routines", guestId)));

const timesRoutine = {
  title: "Stand-up",
  icon: "🗣️",
  schedule: { type: "times", times: ["10:00"], days: [] },
};

describe.skipIf(!TEST_URI)("routines API", () => {
  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_URI;
    process.env.MONGODB_DB = `sa3teen-gad-test-${process.pid}`;
    process.env.JWT_SECRET ??= "integration-test-secret-value";
    await connect();
    await mongoose.connection.dropDatabase();
    await Promise.all([Routine.syncIndexes(), RoutineEvent.syncIndexes(), Settings.syncIndexes()]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe("seeding", () => {
    it("gives a new visitor the starter routines, once", async () => {
      const guest = randomUUID();
      const first = await list(guest);
      expect(first.status).toBe(200);
      expect(first.body.routines.map((r) => r.presetKey)).toEqual([
        "water",
        "prayer-pre",
        "prayer-adhan",
      ]);
      // Prayer anchors resolve because coordinates were geocoded and stored
      expect(first.body.routines[1].nextFireAt).not.toBeNull();
      const settings = await Settings.findOne({ guestId: guest }).lean();
      expect(settings?.location.latitude).toBeCloseTo(30.0444);

      const again = await list(guest);
      expect(again.body.routines).toHaveLength(3);
    });

    it("adopts the browser time zone and returns a week of prayer times", async () => {
      const guest = randomUUID();
      const req = request("GET", "/api/routines", guest);
      req.headers.set("x-timezone", "Asia/Riyadh");
      const { body } = await json<{ timezone: string; prayerTimes: Record<string, unknown> }>(
        await listRoutines(req),
      );
      expect(body.timezone).toBe("Asia/Riyadh");
      expect(Object.keys(body.prayerTimes)).toHaveLength(9);
      expect(Object.values(body.prayerTimes)[0]).toHaveProperty("Fajr");
    });

    it("doesn't double-seed under concurrent first requests", async () => {
      const guest = randomUUID();
      const responses = await Promise.all(Array.from({ length: 5 }, () => list(guest)));
      expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      expect(await Settings.countDocuments({ guestId: guest })).toBe(1);
      expect(await Routine.countDocuments({ guestId: guest })).toBe(3);
    });

    it("migrates the old water/prayer reminder settings", async () => {
      const guest = randomUUID();
      // A settings document saved before routines existed (no routinesSeededAt key)
      await Settings.collection.insertOne({
        guestId: guest,
        userId: null,
        waterReminder: { enabled: true, interval: 20 },
        prayerReminder: { enabled: false, preReminderMinutes: 10 },
        location: { country: "EGY", city: "Cairo" },
      });

      const { body } = await list(guest);
      const [water, pre, adhan] = body.routines;
      expect(water).toMatchObject({
        enabled: true,
        schedule: { type: "interval", everyMin: 20, withinWorkHours: false },
      });
      expect(pre.enabled).toBe(false);
      expect(adhan.enabled).toBe(false);
    });
  });

  describe("CRUD", () => {
    it("validates input", async () => {
      const res = await createRoutine(
        request("POST", "/api/routines", randomUUID(), { title: "", schedule: { type: "times" } }),
      );
      expect(res.status).toBe(400);
    });

    it("creates, updates and deletes a routine", async () => {
      const guest = randomUUID();
      const created = await json<{ routine: RoutineDTO }>(
        await createRoutine(request("POST", "/api/routines", guest, timesRoutine)),
      );
      expect(created.status).toBe(201);
      expect(created.body.routine.nextFireAt).not.toBeNull();
      const id = created.body.routine.id;

      const patched = await json<{ routine: RoutineDTO }>(
        await patchRoutine(
          request("PATCH", `/api/routines/${id}`, guest, { enabled: false }),
          params({ id }),
        ),
      );
      expect(patched.body.routine).toMatchObject({ enabled: false, nextFireAt: null, title: "Stand-up" });

      const empty = await patchRoutine(request("PATCH", `/api/routines/${id}`, guest, {}), params({ id }));
      expect(empty.status).toBe(400);

      const deleted = await deleteRoutine(request("DELETE", `/api/routines/${id}`, guest), params({ id }));
      expect(deleted.status).toBe(200);
      expect(await Routine.findById(id)).toBeNull();
    });

    it("hides other people's routines", async () => {
      const owner = randomUUID();
      const { body } = await json<{ routine: RoutineDTO }>(
        await createRoutine(request("POST", "/api/routines", owner, timesRoutine)),
      );
      const id = body.routine.id;
      const intruder = randomUUID();

      const patch = await patchRoutine(
        request("PATCH", `/api/routines/${id}`, intruder, { title: "pwned" }),
        params({ id }),
      );
      const del = await deleteRoutine(request("DELETE", `/api/routines/${id}`, intruder), params({ id }));
      const bogus = await deleteRoutine(
        request("DELETE", "/api/routines/not-an-id", owner),
        params({ id: "not-an-id" }),
      );
      expect([patch.status, del.status, bogus.status]).toEqual([404, 404, 404]);
      expect((await Routine.findById(id))?.title).toBe("Stand-up");
    });
  });

  describe("events", () => {
    async function setup() {
      const guest = randomUUID();
      const { body } = await json<{ routine: RoutineDTO }>(
        await createRoutine(
          request("POST", "/api/routines", guest, {
            title: "Water",
            kind: "water",
            dailyGoal: 8,
            schedule: { type: "interval", everyMin: 30, withinWorkHours: false },
            delivery: { sound: true, notification: true, deferDuringFocus: false, bypassQuietHours: true },
          }),
        ),
      );
      return { guest, id: body.routine.id };
    }

    const fire = (guest: string, id: string, scheduledFor: string) =>
      createEvent(
        request("POST", `/api/routines/${id}/events`, guest, { status: "pending", scheduledFor }),
        params({ id }),
      );

    it("dedupes the same fire across tabs", async () => {
      const { guest, id } = await setup();
      const at = new Date().toISOString();

      const first = await json<{ deduped: boolean }>(await fire(guest, id, at));
      const second = await json<{ deduped: boolean }>(await fire(guest, id, at));
      expect([first.status, first.body.deduped]).toEqual([201, false]);
      expect([second.status, second.body.deduped]).toEqual([200, true]);

      const concurrentAt = new Date(Date.now() + 1000).toISOString();
      const results = await Promise.all(
        Array.from({ length: 6 }, async () => (await fire(guest, id, concurrentAt)).json()),
      );
      expect(results.filter((r) => !r.deduped)).toHaveLength(1);
      expect(await RoutineEvent.countDocuments({ routineId: id })).toBe(2);
    });

    it("snoozes, then refuses a second response", async () => {
      const { guest, id } = await setup();
      const { body } = await json<{ event: { id: string } }>(
        await fire(guest, id, new Date().toISOString()),
      );
      const eventId = body.event.id;

      const before = Date.now();
      const snoozed = await json<{ routine: RoutineDTO }>(
        await respondEvent(
          request("PATCH", `/api/routines/${id}/events/${eventId}`, guest, {
            status: "snoozed",
            snoozeMinutes: 10,
          }),
          params({ id, eventId }),
        ),
      );
      const until = new Date(snoozed.body.routine.snoozedUntil!).getTime();
      expect(until - before).toBeGreaterThanOrEqual(10 * 60_000 - 1000);
      expect(new Date(snoozed.body.routine.nextFireAt!).getTime()).toBeLessThanOrEqual(until);

      const again = await respondEvent(
        request("PATCH", `/api/routines/${id}/events/${eventId}`, guest, { status: "done" }),
        params({ id, eventId }),
      );
      expect(again.status).toBe(409);
    });

    it("counts manual logs in today's progress and restarts the interval", async () => {
      const { guest, id } = await setup();
      const before = Date.now();
      const logged = await json<{ routine: RoutineDTO }>(
        await createEvent(
          request("POST", `/api/routines/${id}/events`, guest, { status: "done" }),
          params({ id }),
        ),
      );
      expect(logged.status).toBe(201);
      expect(new Date(logged.body.routine.lastTriggeredAt!).getTime()).toBeGreaterThanOrEqual(before);

      const today = await json<{ today: { byRoutine: Record<string, { done: number; fired: number }> } }>(
        await getToday(request("GET", "/api/routines/today", guest)),
      );
      expect(today.body.today.byRoutine[id]).toEqual({ done: 1, fired: 0 });
    });

    it("deletes a routine's history with it", async () => {
      const { guest, id } = await setup();
      await fire(guest, id, new Date().toISOString());
      await deleteRoutine(request("DELETE", `/api/routines/${id}`, guest), params({ id }));
      expect(await RoutineEvent.countDocuments({ routineId: id })).toBe(0);
    });
  });

  describe("scheduling settings", () => {
    it("rejects invalid work hours and time zones", async () => {
      const guest = randomUUID();
      const bad = await putSettings(
        request("PUT", "/api/user/settings", guest, {
          workSchedule: { enabled: true, days: [1], start: "9am", end: "17:00" },
        }),
      );
      const badTz = await putSettings(
        request("PUT", "/api/user/settings", guest, { timezone: "Mars/Olympus" }),
      );
      expect([bad.status, badTz.status]).toEqual([400, 400]);
    });

    it("refreshes stored fire times when the time zone changes", async () => {
      const guest = randomUUID();
      const { body } = await json<{ routine: RoutineDTO }>(
        await createRoutine(request("POST", "/api/routines", guest, timesRoutine)),
      );
      const beforeTz = body.routine.nextFireAt;

      await putSettings(request("PUT", "/api/user/settings", guest, { timezone: "Asia/Tokyo" }));
      const stored = await Routine.findById(body.routine.id).lean();
      expect(stored?.nextFireAt?.toISOString()).not.toBe(beforeTz);
      // 10:00 in Tokyo
      expect(stored?.nextFireAt?.getUTCHours()).toBe(1);
    });

    it("keeps coordinates unless the city changes", async () => {
      const guest = randomUUID();
      await list(guest); // seeds + geocodes Cairo
      const put = (location: object) =>
        putSettings(request("PUT", "/api/user/settings", guest, { location }));

      await put({ country: "EGY", city: "Cairo" });
      expect((await Settings.findOne({ guestId: guest }).lean())?.location.latitude).not.toBeNull();

      const { geocodeCity } = await import("@/lib/geocode");
      vi.mocked(geocodeCity).mockResolvedValueOnce({ latitude: 31.2, longitude: 29.9 });
      await put({ country: "EGY", city: "Alexandria", latitude: 1, longitude: 2 });
      expect((await Settings.findOne({ guestId: guest }).lean())?.location.latitude).toBeCloseTo(31.2);
    });
  });
});
