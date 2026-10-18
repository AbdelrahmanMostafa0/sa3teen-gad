export const PRAYER_NAMES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;
export type PrayerName = (typeof PRAYER_NAMES)[number];

export const WORK_ANCHORS = ["workStart", "workEnd"] as const;
export type WorkAnchor = (typeof WORK_ANCHORS)[number];

export type Anchor = PrayerName | WorkAnchor;

/** 0 = Sunday … 6 = Saturday (same as Date#getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** Wall-clock time, "HH:mm" 24h. */
export type HHMM = string;

export interface WorkSchedule {
  enabled: boolean;
  days: Weekday[];
  /** May be later than `end` for shifts that cross midnight. */
  start: HHMM;
  end: HHMM;
}

export interface QuietHours {
  enabled: boolean;
  /** May be later than `end`, e.g. 23:00–07:00. */
  start: HHMM;
  end: HHMM;
}

export type RoutineSchedule =
  | {
      type: "interval";
      everyMin: number;
      /** Only fire inside work hours (otherwise any time outside quiet hours). */
      withinWorkHours: boolean;
    }
  | { type: "times"; times: HHMM[]; days: Weekday[] }
  | {
      type: "anchor";
      anchors: Anchor[];
      /** Minutes relative to the anchor; negative = before. */
      offsetMin: number;
      days: Weekday[];
    };

export type DailyPrayerTimes = Partial<Record<PrayerName, HHMM>>;

export interface ScheduleContext {
  timezone: string;
  workSchedule: WorkSchedule;
  quietHours: QuietHours;
  /** Prayer times for a local calendar date ("yyyy-MM-dd"); null when unknown. */
  prayerTimes?: (localDate: string) => DailyPrayerTimes | null;
}

export interface ScheduleState {
  /** Base for interval schedules: when it last fired or was acknowledged. */
  lastTriggeredAt?: Date | null;
  /** One-off override set by "snooze". */
  snoozedUntil?: Date | null;
  /** Fire even inside quiet hours (e.g. Fajr). */
  bypassQuietHours?: boolean;
}
