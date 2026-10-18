import {
  MINUTES_PER_DAY,
  MINUTE_MS,
  atLocal,
  inDailyRange,
  isHHMM,
  localDay,
  localMinuteOfDay,
  parseHHMM,
  type LocalDay,
} from "./time";
import {
  ALL_DAYS,
  type Anchor,
  type RoutineSchedule,
  type ScheduleContext,
  type ScheduleState,
  type Weekday,
} from "./types";

/** How far ahead we look before concluding a schedule never fires. */
export const HORIZON_DAYS = 14;

type MinuteRange = [start: number, end: number];
export interface TimeRange {
  start: number; // epoch ms, inclusive
  end: number; // epoch ms, exclusive
}

/** Minutes of `weekday` covered by the work schedule (handles overnight shifts). */
function workMinutes(
  weekday: Weekday,
  days: Weekday[],
  start: number,
  end: number,
): MinuteRange[] {
  const works = (d: number) => days.includes(d as Weekday);
  if (start < end) return works(weekday) ? [[start, end]] : [];

  // Shift crosses midnight (start === end means a full 24h shift): today owns
  // [start, 24:00) and the tail of yesterday's shift is [00:00, end).
  const ranges: MinuteRange[] = [];
  if (works((weekday + 6) % 7)) ranges.push([0, end]);
  if (works(weekday)) ranges.push([start, MINUTES_PER_DAY]);
  return ranges;
}

function quietMinutes(start: number, end: number): MinuteRange[] {
  if (start === end) return [];
  return start < end
    ? [[start, end]]
    : [
        [0, end],
        [start, MINUTES_PER_DAY],
      ];
}

function subtract(ranges: MinuteRange[], cuts: MinuteRange[]): MinuteRange[] {
  let result = ranges;
  for (const [cs, ce] of cuts) {
    result = result.flatMap(([s, e]): MinuteRange[] => {
      if (ce <= s || cs >= e) return [[s, e]];
      const parts: MinuteRange[] = [];
      if (cs > s) parts.push([s, cs]);
      if (ce < e) parts.push([ce, e]);
      return parts;
    });
  }
  return result;
}

function merge(ranges: TimeRange[]): TimeRange[] {
  const sorted = ranges
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);
  const merged: TimeRange[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}

/**
 * Absolute time ranges in which an interval reminder may fire, starting the
 * day before `from` (to catch overnight shifts) and spanning the horizon.
 * Adjacent ranges are merged, so an overnight shift is one continuous range.
 */
export function allowedRanges(
  ctx: ScheduleContext,
  from: Date,
  opts: { withinWorkHours: boolean; bypassQuietHours: boolean },
  horizonDays = HORIZON_DAYS,
): TimeRange[] {
  const { timezone: tz, workSchedule: work, quietHours: quiet } = ctx;
  const workStart = parseHHMM(work.start);
  const workEnd = parseHHMM(work.end);
  const quietCuts =
    quiet.enabled && !opts.bypassQuietHours
      ? quietMinutes(parseHHMM(quiet.start), parseHHMM(quiet.end))
      : [];

  const ranges: TimeRange[] = [];
  for (let i = -1; i <= horizonDays; i++) {
    const day = localDay(tz, from, i);
    const base: MinuteRange[] =
      opts.withinWorkHours && work.enabled
        ? workMinutes(day.weekday, work.days, workStart, workEnd)
        : [[0, MINUTES_PER_DAY]];

    for (const [s, e] of subtract(base, quietCuts)) {
      ranges.push({
        start: atLocal(tz, day, s).getTime(),
        end: atLocal(tz, day, e).getTime(),
      });
    }
  }
  return merge(ranges);
}

function quietChecker(ctx: ScheduleContext, state: ScheduleState) {
  const { quietHours: quiet, timezone: tz } = ctx;
  if (!quiet.enabled || state.bypassQuietHours) return () => false;
  const start = parseHHMM(quiet.start);
  const end = parseHHMM(quiet.end);
  return (t: Date) => inDailyRange(localMinuteOfDay(tz, t), start, end);
}

function anchorMinutes(
  anchor: Anchor,
  day: LocalDay,
  ctx: ScheduleContext,
): number | null {
  const work = ctx.workSchedule;
  if (anchor === "workStart" || anchor === "workEnd") {
    if (!work.enabled || !work.days.includes(day.weekday)) return null;
    const start = parseHHMM(work.start);
    const end = parseHHMM(work.end);
    if (anchor === "workStart") return start;
    return end > start ? end : end + MINUTES_PER_DAY; // overnight shift ends tomorrow
  }
  const time = ctx.prayerTimes?.(day.key)?.[anchor];
  return time && isHHMM(time) ? parseHHMM(time) : null;
}

function nextInterval(
  schedule: Extract<RoutineSchedule, { type: "interval" }>,
  ctx: ScheduleContext,
  after: Date,
  state: ScheduleState,
): Date | null {
  const every = schedule.everyMin * MINUTE_MS;
  const now = after.getTime();
  const base = state.lastTriggeredAt?.getTime() ?? now;
  // Overdue (e.g. the laptop was asleep): fire right away rather than burst.
  const candidate = Math.max(base + every, now);

  const ranges = allowedRanges(ctx, after, {
    withinWorkHours: schedule.withinWorkHours,
    bypassQuietHours: !!state.bypassQuietHours,
  });

  for (const r of ranges) {
    if (r.end <= candidate) continue;
    if (candidate >= r.start) return new Date(candidate);
    // Entering a fresh window (start of the workday): wait one interval.
    const t = r.start + every;
    if (t < r.end) return new Date(t);
  }
  return null;
}

function nextTimes(
  schedule: Extract<RoutineSchedule, { type: "times" }>,
  ctx: ScheduleContext,
  after: Date,
  state: ScheduleState,
): Date | null {
  const days = schedule.days.length ? schedule.days : ALL_DAYS;
  const minutes = schedule.times.map(parseHHMM).sort((a, b) => a - b);
  const isQuiet = quietChecker(ctx, state);

  // 8 days covers a weekly schedule whose slot today already passed.
  for (let i = 0; i <= 8; i++) {
    const day = localDay(ctx.timezone, after, i);
    if (!days.includes(day.weekday)) continue;
    for (const m of minutes) {
      const t = atLocal(ctx.timezone, day, m);
      if (t > after && !isQuiet(t)) return t;
    }
  }
  return null;
}

function nextAnchor(
  schedule: Extract<RoutineSchedule, { type: "anchor" }>,
  ctx: ScheduleContext,
  after: Date,
  state: ScheduleState,
): Date | null {
  const days = schedule.days.length ? schedule.days : ALL_DAYS;
  const offset = schedule.offsetMin * MINUTE_MS;
  const isQuiet = quietChecker(ctx, state);
  let best: number | null = null;

  // Offsets can push a fire across midnight, so scan every day in range and
  // keep the earliest instead of stopping at the first match.
  for (let i = -1; i <= 8; i++) {
    const day = localDay(ctx.timezone, after, i);
    if (!days.includes(day.weekday)) continue;
    for (const anchor of schedule.anchors) {
      const minutes = anchorMinutes(anchor, day, ctx);
      if (minutes === null) continue;
      const t = atLocal(ctx.timezone, day, minutes).getTime() + offset;
      if (t <= after.getTime() || isQuiet(new Date(t))) continue;
      if (best === null || t < best) best = t;
    }
  }
  return best === null ? null : new Date(best);
}

/**
 * The next time a routine should fire after `after`, or null if it won't fire
 * within the horizon (or depends on prayer times that aren't known yet).
 *
 * Times/anchor schedules return an instant strictly after `after`. Interval
 * schedules may return `after` itself when the reminder is overdue.
 */
export function nextFireAt(
  schedule: RoutineSchedule,
  ctx: ScheduleContext,
  after: Date,
  state: ScheduleState = {},
): Date | null {
  let regular: Date | null;
  switch (schedule.type) {
    case "interval":
      regular = nextInterval(schedule, ctx, after, state);
      break;
    case "times":
      regular = nextTimes(schedule, ctx, after, state);
      break;
    case "anchor":
      regular = nextAnchor(schedule, ctx, after, state);
      break;
  }

  const snooze =
    state.snoozedUntil && state.snoozedUntil > after ? state.snoozedUntil : null;
  if (snooze && (!regular || snooze < regular)) return snooze;
  return regular;
}

/**
 * The next `count` fire times, assuming each reminder is acknowledged as it
 * fires. Used for the "upcoming reminders" preview.
 */
export function upcomingFires(
  schedule: RoutineSchedule,
  ctx: ScheduleContext,
  from: Date,
  count: number,
  state: ScheduleState = {},
): Date[] {
  const fires: Date[] = [];
  let after = from;
  let current: ScheduleState = state;

  while (fires.length < count) {
    const t = nextFireAt(schedule, ctx, after, current);
    if (!t || (fires.length && t <= fires[fires.length - 1])) break;
    fires.push(t);
    current = { ...current, lastTriggeredAt: t, snoozedUntil: null };
    after = t;
  }
  return fires;
}
