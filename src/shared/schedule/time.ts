import { TZDate } from "@date-fns/tz";
import type { HHMM, Weekday } from "./types";

export const MINUTES_PER_DAY = 1440;
export const MINUTE_MS = 60_000;

const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isHHMM(value: string): value is HHMM {
  return HHMM_RE.test(value);
}

export function parseHHMM(value: HHMM): number {
  const match = HHMM_RE.exec(value);
  if (!match) throw new Error(`Invalid time "${value}", expected HH:mm`);
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatHHMM(minutes: number): HHMM {
  const m = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(m / 60);
  return `${String(h).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** A calendar day in a specific time zone. */
export interface LocalDay {
  year: number;
  month: number; // 0-based
  day: number;
  weekday: Weekday;
  /** "yyyy-MM-dd" */
  key: string;
}

function toKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The local day containing `instant`, shifted by `offsetDays`. */
export function localDay(tz: string, instant: Date, offsetDays = 0): LocalDay {
  const z = new TZDate(instant.getTime(), tz);
  // Noon avoids DST edges when normalising day overflow.
  const noon = new TZDate(z.getFullYear(), z.getMonth(), z.getDate() + offsetDays, 12, 0, tz);
  return {
    year: noon.getFullYear(),
    month: noon.getMonth(),
    day: noon.getDate(),
    weekday: noon.getDay() as Weekday,
    key: toKey(noon.getFullYear(), noon.getMonth(), noon.getDate()),
  };
}

export function localDateKey(tz: string, instant: Date): string {
  return localDay(tz, instant).key;
}

/**
 * The instant at `minutes` past local midnight of `day`. Minutes may exceed a
 * day (or be negative) and roll into neighbouring days. Wall-clock times that
 * don't exist because of DST resolve forward, e.g. 02:30 -> 03:30.
 */
export function atLocal(tz: string, day: LocalDay, minutes: number): Date {
  const dayShift = Math.floor(minutes / MINUTES_PER_DAY);
  const rest = minutes - dayShift * MINUTES_PER_DAY;
  const z = new TZDate(
    day.year,
    day.month,
    day.day + dayShift,
    Math.floor(rest / 60),
    rest % 60,
    tz,
  );
  return new Date(z.getTime());
}

/** Minutes past local midnight for `instant` in `tz`. */
export function localMinuteOfDay(tz: string, instant: Date): number {
  const z = new TZDate(instant.getTime(), tz);
  return z.getHours() * 60 + z.getMinutes();
}

/** Whether `minute` falls in [start, end), where the range may wrap midnight. */
export function inDailyRange(minute: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
