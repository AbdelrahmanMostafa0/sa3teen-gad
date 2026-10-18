import { z } from "zod";
import { PRAYER_NAMES, WORK_ANCHORS, type Weekday } from "../schedule/types";
import { isValidTimeZone } from "../schedule/time";

export const ROUTINE_KINDS = [
  "water",
  "eyes",
  "stretch",
  "posture",
  "adhkar",
  "prayer",
  "quran",
  "custom",
] as const;
export type RoutineKind = (typeof ROUTINE_KINDS)[number];

export const EVENT_STATUSES = ["pending", "done", "snoozed", "skipped", "missed"] as const;
export type RoutineEventStatus = (typeof EVENT_STATUSES)[number];

export const hhmmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm (24h)");

const daysSchema = z
  .array(z.number().int().min(0).max(6))
  .max(7)
  .transform((days) => [...new Set(days)].sort((a, b) => a - b) as Weekday[]);

export const anchorSchema = z.enum([...PRAYER_NAMES, ...WORK_ANCHORS]);

export const scheduleSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("interval"),
    everyMin: z.number().int().min(5).max(480),
    withinWorkHours: z.boolean(),
  }),
  z.object({
    type: z.literal("times"),
    times: z
      .array(hhmmSchema)
      .min(1)
      .max(12)
      .transform((times) => [...new Set(times)].sort()),
    days: daysSchema,
  }),
  z.object({
    type: z.literal("anchor"),
    anchors: z
      .array(anchorSchema)
      .min(1)
      .max(7)
      .transform((anchors) => [...new Set(anchors)]),
    offsetMin: z.number().int().min(-180).max(180),
    days: daysSchema,
  }),
]);

export const deliverySchema = z.object({
  /** Play a sound when it fires. */
  sound: z.boolean(),
  /** Also show a system notification when the tab is in the background. */
  notification: z.boolean(),
  /** Hold the reminder until the current focus session ends. */
  deferDuringFocus: z.boolean(),
  /** Fire even inside quiet hours (e.g. Fajr). */
  bypassQuietHours: z.boolean(),
});
export type RoutineDelivery = z.infer<typeof deliverySchema>;

export const DEFAULT_DELIVERY: RoutineDelivery = {
  sound: true,
  notification: true,
  deferDuringFocus: false,
  bypassQuietHours: false,
};

const routineFields = {
  title: z.string().trim().min(1).max(60),
  icon: z.string().trim().min(1).max(8),
  kind: z.enum(ROUTINE_KINDS),
  schedule: scheduleSchema,
  delivery: deliverySchema,
  dailyGoal: z.number().int().min(1).max(50).nullable(),
  enabled: z.boolean(),
  presetKey: z.string().max(40).nullable(),
};

export const createRoutineSchema = z.object({
  ...routineFields,
  icon: routineFields.icon.default("⏰"),
  kind: routineFields.kind.default("custom"),
  delivery: deliverySchema.default(DEFAULT_DELIVERY),
  dailyGoal: routineFields.dailyGoal.default(null),
  enabled: routineFields.enabled.default(true),
  presetKey: routineFields.presetKey.default(null),
});
export type CreateRoutineInput = z.input<typeof createRoutineSchema>;
export type RoutineData = z.output<typeof createRoutineSchema>;

// No defaults here: a PATCH must never reset fields it didn't send.
export const updateRoutineSchema = z
  .object(routineFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, "Nothing to update");
export type UpdateRoutineInput = z.input<typeof updateRoutineSchema>;

export const createEventSchema = z
  .object({
    status: z.enum(["pending", "done", "skipped", "missed"]),
    /** The fire time this event belongs to; dedupes across tabs/devices. */
    scheduledFor: z.coerce.date().optional(),
  })
  .refine(
    (e) => !(e.status === "pending" || e.status === "missed") || e.scheduledFor,
    { message: "scheduledFor is required for fired events", path: ["scheduledFor"] },
  );
export type CreateEventInput = z.input<typeof createEventSchema>;

export const respondEventSchema = z
  .object({
    status: z.enum(["done", "skipped", "snoozed"]),
    snoozeMinutes: z.number().int().min(1).max(240).optional(),
  })
  .refine((e) => e.status !== "snoozed" || e.snoozeMinutes, {
    message: "snoozeMinutes is required when snoozing",
    path: ["snoozeMinutes"],
  });
export type RespondEventInput = z.input<typeof respondEventSchema>;

export const workScheduleSchema = z.object({
  enabled: z.boolean(),
  days: daysSchema,
  start: hhmmSchema,
  end: hhmmSchema,
});

export const quietHoursSchema = z.object({
  enabled: z.boolean(),
  start: hhmmSchema,
  end: hhmmSchema,
});

export const timezoneSchema = z.string().refine(isValidTimeZone, "Unknown time zone");
