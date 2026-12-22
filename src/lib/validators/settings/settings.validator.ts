import z from "zod";

const prayerSchema = z
  .object({ pre: z.boolean(), atTime: z.boolean() })
  .partial();

export const updateSettingsSchema = z
  .object({
    timers: z
      .object({
        focusDurationTime: z.number().int().min(1).max(120),
        shortBreakDuration: z.number().int().min(1).max(60),
        longBreakDuration: z.number().int().min(1).max(120),
      })
      .partial(),
    waterReminder: z
      .object({
        enabled: z.boolean(),
        interval: z.number().int().min(5).max(180),
      })
      .partial(),
    prayerReminder: z
      .object({
        enabled: z.boolean(),
        preReminderMinutes: z.number().int().min(1).max(60),
        preReminderEnabled: z.boolean(),
        atTimeReminderEnabled: z.boolean(),
        perPrayer: z
          .object({
            Fajr: prayerSchema,
            Dhuhr: prayerSchema,
            Asr: prayerSchema,
            Maghrib: prayerSchema,
            Isha: prayerSchema,
          })
          .partial(),
      })
      .partial(),
    location: z.object({
      country: z.string().trim().min(1).max(100),
      city: z.string().trim().min(1).max(100),
    }),
    ui: z.object({ prayerTimesPosition: z.enum(["top", "left", "right"]) }),
    homeTaskFilter: z.enum(["today", "week", "month", "all_time"]),
  })
  .partial();

/**
 * `{ timers: { focusDurationTime: 30 } }` → `{ "timers.focusDurationTime": 30 }`
 * so that a partial update never wipes the sibling fields.
 */
export function toDottedPaths(
  value: Record<string, unknown>,
  prefix = "",
): Record<string, unknown> {
  return Object.entries(value).reduce<Record<string, unknown>>(
    (paths, [key, entry]) => {
      if (entry === undefined) return paths;
      const path = prefix ? `${prefix}.${key}` : key;
      if (entry !== null && typeof entry === "object") {
        return {
          ...paths,
          ...toDottedPaths(entry as Record<string, unknown>, path),
        };
      }
      return { ...paths, [path]: entry };
    },
    {},
  );
}
