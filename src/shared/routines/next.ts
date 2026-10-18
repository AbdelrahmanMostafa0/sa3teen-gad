import { nextFireAt, upcomingFires } from "../schedule/engine";
import type {
  DailyPrayerTimes,
  QuietHours,
  RoutineSchedule,
  ScheduleContext,
  ScheduleState,
  WorkSchedule,
} from "../schedule/types";

export const DEFAULT_TIMEZONE = "Africa/Cairo";

export const DEFAULT_WORK_SCHEDULE: WorkSchedule = {
  enabled: true,
  days: [0, 1, 2, 3, 4],
  start: "09:00",
  end: "17:00",
};

export const DEFAULT_QUIET_HOURS: QuietHours = {
  enabled: true,
  start: "23:00",
  end: "07:00",
};

export interface ScheduleSettings {
  timezone?: string | null;
  workSchedule?: WorkSchedule | null;
  quietHours?: QuietHours | null;
}

export function scheduleContextFromSettings(
  settings: ScheduleSettings,
  prayerTimes?: (localDate: string) => DailyPrayerTimes | null,
): ScheduleContext {
  return {
    timezone: settings.timezone || DEFAULT_TIMEZONE,
    workSchedule: settings.workSchedule ?? DEFAULT_WORK_SCHEDULE,
    quietHours: settings.quietHours ?? DEFAULT_QUIET_HOURS,
    prayerTimes,
  };
}

/** The scheduling-relevant slice of a routine, as stored or as sent over the wire. */
export interface SchedulableRoutine {
  enabled: boolean;
  schedule: RoutineSchedule;
  delivery: { bypassQuietHours: boolean };
  lastTriggeredAt?: Date | string | null;
  snoozedUntil?: Date | string | null;
}

const toDate = (v: Date | string | null | undefined) => (v ? new Date(v) : null);

function stateOf(routine: SchedulableRoutine): ScheduleState {
  return {
    lastTriggeredAt: toDate(routine.lastTriggeredAt),
    snoozedUntil: toDate(routine.snoozedUntil),
    bypassQuietHours: routine.delivery.bypassQuietHours,
  };
}

export function routineNextFire(
  routine: SchedulableRoutine,
  ctx: ScheduleContext,
  after: Date = new Date(),
): Date | null {
  if (!routine.enabled) return null;
  return nextFireAt(routine.schedule, ctx, after, stateOf(routine));
}

export function routineUpcomingFires(
  routine: SchedulableRoutine,
  ctx: ScheduleContext,
  count: number,
  from: Date = new Date(),
): Date[] {
  return upcomingFires(routine.schedule, ctx, from, count, stateOf(routine));
}
