import { SettingsType } from "@/types/user";
import { Schema, model, models } from "mongoose";
import { CALCULATION_METHODS } from "@/shared/prayer/prayerTimes";
import { DEFAULT_QUIET_HOURS, DEFAULT_WORK_SCHEDULE } from "@/shared/routines/next";
export interface ISettings extends SettingsType {
  _id: string;
  userId?: string | null;
  guestId?: string | null;
  /**
   * When the user's routines were first created. Documents from before
   * routines existed don't have this key at all, which is how the legacy
   * water/prayer reminders get migrated (see seedRoutinesIfNeeded).
   */
  routinesSeededAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
const PerPrayerSchema = new Schema(
  {
    pre: { type: Boolean, default: true },
    atTime: { type: Boolean, default: true },
  },
  { _id: false },
);
const SettingsSchema = new Schema<ISettings>(
  {
    userId: {
      type: String,
      default: null,
    },
    guestId: {
      type: String,
      default: null,
    },

    timers: {
      focusDurationTime: { type: Number, default: 25 },
      shortBreakDuration: { type: Number, default: 5 },
      longBreakDuration: { type: Number, default: 15 },
    },

    waterReminder: {
      enabled: { type: Boolean, default: true },
      interval: { type: Number, default: 15 },
    },
    homeTaskFilter: {
      type: String,
      enum: ["today", "week", "month", "all_time"],
      default: "week",
    },
    prayerReminder: {
      enabled: { type: Boolean, default: true },
      preReminderMinutes: { type: Number, default: 10 },
      preReminderEnabled: { type: Boolean, default: true },
      atTimeReminderEnabled: { type: Boolean, default: true },

      perPrayer: {
        Fajr: { type: PerPrayerSchema, default: () => ({}) },
        Dhuhr: { type: PerPrayerSchema, default: () => ({}) },
        Asr: { type: PerPrayerSchema, default: () => ({}) },
        Maghrib: { type: PerPrayerSchema, default: () => ({}) },
        Isha: { type: PerPrayerSchema, default: () => ({}) },
      },
    },

    location: {
      country: { type: String, default: "EGY" },
      city: { type: String, default: "Cairo" },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      method: { type: String, enum: [...CALCULATION_METHODS, null], default: null },
    },

    timezone: { type: String, default: null },

    workSchedule: {
      enabled: { type: Boolean, default: DEFAULT_WORK_SCHEDULE.enabled },
      days: { type: [Number], default: () => [...DEFAULT_WORK_SCHEDULE.days] },
      start: { type: String, default: DEFAULT_WORK_SCHEDULE.start },
      end: { type: String, default: DEFAULT_WORK_SCHEDULE.end },
    },

    quietHours: {
      enabled: { type: Boolean, default: DEFAULT_QUIET_HOURS.enabled },
      start: { type: String, default: DEFAULT_QUIET_HOURS.start },
      end: { type: String, default: DEFAULT_QUIET_HOURS.end },
    },

    routinesSeededAt: { type: Date, default: null },

    ui: {
      prayerTimesPosition: {
        type: String,
        enum: ["top", "left", "right"],
        default: "top",
      },
    },
  },
  {
    timestamps: true,
    strict: "throw",
  },
);

// One settings document per user / guest. Partial so the null side of the
// pair doesn't collide. Run `npm run migrate:dedupe-settings` before deploying
// if older duplicate documents exist, or the index build will fail.
SettingsSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: "string" } } },
);
SettingsSchema.index(
  { guestId: 1 },
  { unique: true, partialFilterExpression: { guestId: { $type: "string" } } },
);

SettingsSchema.pre("validate", function () {
  if (!this.userId && !this.guestId) {
    throw new Error("Settings must belong to a user or a guest");
  }

  if (this.userId && this.guestId) {
    throw new Error("Settings cannot belong to both user and guest");
  }
});

const Settings =
  models.Settings || model<ISettings>("Settings", SettingsSchema);

export default Settings;
