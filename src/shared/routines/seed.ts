import { PRAYER_NAMES, type PrayerName } from "../schedule/types";
import { getPreset, routineFromPreset } from "./presets";
import type { RoutineData } from "./schema";

/** The reminder fields of the old settings document (pre-routines). */
export interface LegacyReminderSettings {
  waterReminder?: { enabled?: boolean; interval?: number };
  prayerReminder?: {
    enabled?: boolean;
    preReminderMinutes?: number;
    preReminderEnabled?: boolean;
    atTimeReminderEnabled?: boolean;
    perPrayer?: Partial<Record<PrayerName, { pre?: boolean; atTime?: boolean }>>;
  };
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Converts the old hardcoded water/prayer reminder settings into routines so
 * existing users keep exactly what they had configured.
 */
export function routinesFromLegacySettings(settings: LegacyReminderSettings): RoutineData[] {
  const water = settings.waterReminder ?? {};
  const prayer = settings.prayerReminder ?? {};
  const perPrayer = prayer.perPrayer ?? {};

  const waterRoutine = routineFromPreset(getPreset("water")!);
  waterRoutine.enabled = water.enabled ?? false;
  waterRoutine.schedule = {
    type: "interval",
    everyMin: clamp(Math.round(water.interval ?? 30), 5, 480),
    // The old reminder ran all day, not just in work hours.
    withinWorkHours: false,
  };

  const prayersWhere = (flag: "pre" | "atTime") =>
    PRAYER_NAMES.filter((name) => perPrayer[name]?.[flag] ?? true);

  const pre = routineFromPreset(getPreset("prayer-pre")!);
  const preAnchors = prayersWhere("pre");
  const preMinutes = clamp(Math.round(prayer.preReminderMinutes ?? 10), 1, 180);
  pre.schedule = {
    type: "anchor",
    // A routine needs at least one anchor; keep all and disable it instead.
    anchors: preAnchors.length ? preAnchors : [...PRAYER_NAMES],
    offsetMin: -preMinutes,
    days: [],
  };
  pre.enabled = !!prayer.enabled && (prayer.preReminderEnabled ?? true) && preAnchors.length > 0;

  const atTime = routineFromPreset(getPreset("prayer-adhan")!);
  const atAnchors = prayersWhere("atTime");
  atTime.schedule = {
    type: "anchor",
    anchors: atAnchors.length ? atAnchors : [...PRAYER_NAMES],
    offsetMin: 0,
    days: [],
  };
  atTime.enabled =
    !!prayer.enabled && (prayer.atTimeReminderEnabled ?? true) && atAnchors.length > 0;

  return [waterRoutine, pre, atTime];
}
