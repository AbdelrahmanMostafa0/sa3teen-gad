import type { QuietHours, WorkSchedule } from "@/shared/schedule/types";
import type { CalculationMethodName } from "@/shared/prayer/prayerTimes";
import { DEFAULT_QUIET_HOURS, DEFAULT_WORK_SCHEDULE } from "@/shared/routines/next";

// Export prayer name type for use across the app
export type PrayerName = "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

export const defaultSettings: SettingsType = {
  timers: {
    focusDurationTime: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
  },
  waterReminder: {
    enabled: false,
    interval: 15,
  },
  prayerReminder: {
    enabled: false,
    preReminderMinutes: 10,
    preReminderEnabled: true,
    atTimeReminderEnabled: true,
    perPrayer: {
      Fajr: { pre: true, atTime: true },
      Dhuhr: { pre: true, atTime: true },
      Asr: { pre: true, atTime: true },
      Maghrib: { pre: true, atTime: true },
      Isha: { pre: true, atTime: true },
    },
  },
  location: {
    country: "EGY",
    city: "Cairo",
    latitude: null,
    longitude: null,
    method: null,
  },
  ui: {
    prayerTimesPosition: "top",
  },
  homeTaskFilter: "all_time",
  timezone: null,
  workSchedule: DEFAULT_WORK_SCHEDULE,
  quietHours: DEFAULT_QUIET_HOURS,
};
export interface SettingsType {
  timers: {
    focusDurationTime: number;
    shortBreakDuration: number;
    longBreakDuration: number;
  };
  waterReminder: {
    enabled: boolean;
    interval: number;
  };
  prayerReminder: {
    enabled: boolean;
    preReminderMinutes: number;
    preReminderEnabled: boolean;
    atTimeReminderEnabled: boolean;
    perPrayer: {
      [key in PrayerName]: {
        pre: boolean;
        atTime: boolean;
      };
    };
  };
  location: {
    country: string;
    city: string;
    /** Geocoded from city/country on the server for prayer-time calculation. */
    latitude?: number | null;
    longitude?: number | null;
    method?: CalculationMethodName | null;
  };
  ui: {
    prayerTimesPosition: "top" | "left" | "right";
  };
  homeTaskFilter: "today" | "week" | "month" | "all_time";
  /** IANA zone, set from the browser on first load. */
  timezone: string | null;
  workSchedule: WorkSchedule;
  quietHours: QuietHours;
}
export interface IUser {
  _id: string;
  fullName: string;
  email: string;
  password?: string;
  profilePicture: string;
  provider: string;
  googleId?: string;
  settings: SettingsType;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}
export type SettingsUpdateInput = DeepPartial<SettingsType>;
