import type { AnyBulkWriteOperation, HydratedDocument } from "mongoose";
import type { AuthId } from "@/lib/auth-context";
import { geocodeCity } from "@/lib/geocode";
import Routine, { type IRoutine } from "@/lib/models/routine";
import RoutineEvent, { type IRoutineEvent } from "@/lib/models/routineEvent";
import Settings, { type ISettings } from "@/lib/models/settings";
import {
  createPrayerTimesProvider,
  methodForCountry,
  type PrayerLocation,
} from "@/shared/prayer/prayerTimes";
import { getPreset, routineFromPreset } from "@/shared/routines/presets";
import { routineNextFire, scheduleContextFromSettings } from "@/shared/routines/next";
import type { RoutineData } from "@/shared/routines/schema";
import { routinesFromLegacySettings } from "@/shared/routines/seed";
import {
  isValidTimeZone,
  localDay,
  localDateKey,
  type DailyPrayerTimes,
  type ScheduleContext,
} from "@/shared/schedule";
import type { RoutineDTO, RoutineEventDTO, TodayProgress } from "@/types/routines";

type SettingsDoc = ISettings & { save(): Promise<unknown> };
export type RoutineDoc = HydratedDocument<IRoutine>;

/** Routines every new account starts with; the rest live in the preset gallery. */
const STARTER_PRESETS = ["water", "prayer-pre", "prayer-adhan"];

/** Atomic get-or-create; the unique index makes concurrent first requests safe. */
export async function getOrCreateSettings(authId: AuthId): Promise<SettingsDoc> {
  const upsert = () =>
    Settings.findOneAndUpdate(
      authId,
      { $setOnInsert: authId },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  try {
    return (await upsert())!;
  } catch (err) {
    // Lost an upsert race on the unique index: the document exists now.
    if ((err as { code?: number }).code === 11000) return (await upsert())!;
    throw err;
  }
}

/** Geocodes the prayer location once and stores it on the settings document. */
async function ensureCoordinates(settings: SettingsDoc): Promise<PrayerLocation | null> {
  const loc = settings.location;
  if (loc.latitude == null || loc.longitude == null) {
    const point = loc.city && loc.country ? await geocodeCity(loc.city, loc.country) : null;
    if (!point) return null;
    await Settings.updateOne(
      { _id: settings._id },
      { $set: { "location.latitude": point.latitude, "location.longitude": point.longitude } },
    );
    loc.latitude = point.latitude;
    loc.longitude = point.longitude;
  }
  return {
    latitude: loc.latitude!,
    longitude: loc.longitude!,
    method: loc.method ?? methodForCountry(loc.country),
  };
}

export async function loadScheduleContext(authId: AuthId, browserTimezone?: string | null) {
  const settings = await getOrCreateSettings(authId);
  // Adopt the browser's zone the first time we see one.
  if (!settings.timezone && browserTimezone && isValidTimeZone(browserTimezone)) {
    await Settings.updateOne({ _id: settings._id }, { $set: { timezone: browserTimezone } });
    settings.timezone = browserTimezone;
  }
  const location = await ensureCoordinates(settings);
  const timezone = settings.timezone || undefined;
  const base = scheduleContextFromSettings({
    timezone,
    workSchedule: settings.workSchedule,
    quietHours: settings.quietHours,
  });
  const ctx: ScheduleContext = {
    ...base,
    prayerTimes: createPrayerTimesProvider(location, base.timezone),
  };
  return { settings, ctx };
}

/**
 * Creates a user's first routines exactly once. Settings saved before routines
 * existed don't have `routinesSeededAt` at all, so their old water/prayer
 * reminder config is migrated; newer accounts get the starter presets.
 */
export async function seedRoutinesIfNeeded(authId: AuthId, ctx: ScheduleContext) {
  const raw = await Settings.findOne(authId).lean<Record<string, unknown>>();
  if (!raw || raw.routinesSeededAt) return;
  const isLegacy = !Object.hasOwn(raw, "routinesSeededAt");

  // Atomic claim so concurrent requests can't seed twice.
  const claim = await Settings.updateOne(
    { ...authId, routinesSeededAt: null },
    { $set: { routinesSeededAt: new Date() } },
  );
  if (claim.modifiedCount !== 1) return;
  if ((await Routine.countDocuments(authId)) > 0) return;

  const routines: RoutineData[] = isLegacy
    ? routinesFromLegacySettings(raw)
    : STARTER_PRESETS.map((key) => routineFromPreset(getPreset(key)!));

  const now = new Date();
  await Routine.insertMany(
    routines.map((r) => ({ ...r, ...authId, nextFireAt: routineNextFire(r, ctx, now) })),
  );
}

export function authIdOf(doc: { userId?: string | null; guestId?: string | null }): AuthId {
  return doc.userId ? { userId: doc.userId } : { guestId: doc.guestId! };
}

/**
 * Claims the reminder due at `scheduledFor` and advances the routine. Used by
 * open tabs and the push worker alike: the unique (routineId, scheduledFor)
 * index guarantees exactly one caller gets `deduped: false` and delivers it.
 */
export async function recordFire(
  routine: RoutineDoc,
  scheduledFor: Date,
  status: "pending" | "missed",
  ctx: ScheduleContext,
  now = new Date(),
) {
  let deduped = false;
  try {
    const result = await RoutineEvent.updateOne(
      { routineId: routine._id, scheduledFor },
      {
        $setOnInsert: {
          ...authIdOf(routine),
          routineId: routine._id,
          scheduledFor,
          status,
          firedAt: now,
          localDate: localDateKey(ctx.timezone, now),
        },
      },
      { upsert: true },
    );
    deduped = result.upsertedCount === 0;
  } catch (err) {
    // Two upserts raced on the unique index: the other one won.
    if ((err as { code?: number }).code !== 11000) throw err;
    deduped = true;
  }
  const event = await RoutineEvent.findOne({ routineId: routine._id, scheduledFor });

  if (!deduped) {
    routine.lastTriggeredAt = now;
    if (routine.snoozedUntil && routine.snoozedUntil <= now) routine.snoozedUntil = null;
    routine.nextFireAt = routineNextFire(routine, ctx, now);
    await routine.save();
  }
  return { deduped, event };
}

/** A manual "+1" / "did it" log outside any reminder. */
export async function recordManualLog(
  routine: RoutineDoc,
  status: "done" | "skipped" | "pending" | "missed",
  scheduledFor: Date | null,
  ctx: ScheduleContext,
  now = new Date(),
) {
  const event = await RoutineEvent.create({
    ...authIdOf(routine),
    routineId: routine._id,
    status,
    scheduledFor,
    firedAt: now,
    respondedAt: now,
    localDate: localDateKey(ctx.timezone, now),
  });
  // Drinking water manually restarts the interval timer too.
  if (status === "done" && routine.schedule.type === "interval") routine.lastTriggeredAt = now;
  if (routine.snoozedUntil && routine.snoozedUntil <= now) routine.snoozedUntil = null;
  routine.nextFireAt = routineNextFire(routine, ctx, now);
  await routine.save();
  return { deduped: false, event };
}

/** Recomputes the stored nextFireAt after settings that affect scheduling change. */
export async function refreshNextFireAt(authId: AuthId, ctx: ScheduleContext) {
  const routines = await Routine.find(authId).lean<IRoutine[]>();
  if (!routines.length) return;
  const now = new Date();
  const ops: AnyBulkWriteOperation<IRoutine>[] = routines.map((r) => ({
    updateOne: {
      filter: { _id: r._id },
      update: { $set: { nextFireAt: routineNextFire(r, ctx, now) } },
    },
  }));
  await Routine.bulkWrite(ops);
}

export async function todayProgress(
  authId: AuthId,
  ctx: ScheduleContext,
  now = new Date(),
): Promise<TodayProgress> {
  const date = localDateKey(ctx.timezone, now);
  const rows = await RoutineEvent.aggregate<{ _id: unknown; fired: number; done: number }>([
    { $match: { ...authId, localDate: date } },
    {
      $group: {
        _id: "$routineId",
        fired: { $sum: { $cond: [{ $ne: ["$scheduledFor", null] }, 1, 0] } },
        done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
      },
    },
  ]);
  return {
    date,
    byRoutine: Object.fromEntries(
      rows.map((r) => [String(r._id), { fired: r.fired, done: r.done }]),
    ),
  };
}

/** Prayer times from yesterday through the next week, keyed by local date. */
export function prayerTimesWindow(ctx: ScheduleContext, now = new Date()) {
  const window: Record<string, DailyPrayerTimes> = {};
  for (let i = -1; i <= 7; i++) {
    const { key } = localDay(ctx.timezone, now, i);
    const times = ctx.prayerTimes?.(key);
    if (times) window[key] = times;
  }
  return window;
}

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

export function routineResponse(routine: IRoutine): RoutineDTO {
  return {
    id: String(routine._id),
    title: routine.title,
    icon: routine.icon,
    kind: routine.kind,
    schedule: routine.schedule,
    delivery: routine.delivery,
    dailyGoal: routine.dailyGoal,
    enabled: routine.enabled,
    presetKey: routine.presetKey,
    lastTriggeredAt: iso(routine.lastTriggeredAt),
    snoozedUntil: iso(routine.snoozedUntil),
    nextFireAt: iso(routine.nextFireAt),
    createdAt: iso(routine.createdAt)!,
  };
}

export function eventResponse(event: IRoutineEvent): RoutineEventDTO {
  return {
    id: String(event._id),
    routineId: String(event.routineId),
    status: event.status,
    scheduledFor: iso(event.scheduledFor),
    firedAt: iso(event.firedAt)!,
    respondedAt: iso(event.respondedAt),
    localDate: event.localDate,
  };
}
