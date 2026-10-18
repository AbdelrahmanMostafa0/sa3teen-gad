import { Schema, model, models, type Model } from "mongoose";
import { ROUTINE_KINDS, type RoutineDelivery, type RoutineKind } from "@/shared/routines/schema";
import type { RoutineSchedule } from "@/shared/schedule/types";

export interface IRoutine {
  _id: string;
  userId?: string | null;
  guestId?: string | null;
  title: string;
  icon: string;
  kind: RoutineKind;
  schedule: RoutineSchedule;
  delivery: RoutineDelivery;
  dailyGoal: number | null;
  enabled: boolean;
  presetKey: string | null;
  /** Base for interval schedules: last fire or acknowledgement. */
  lastTriggeredAt: Date | null;
  snoozedUntil: Date | null;
  /** Denormalised so the background worker can query due routines by index. */
  nextFireAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Validated by zod at the API boundary (shared/routines/schema.ts); arrays
// default to undefined so an interval schedule doesn't store empty lists.
const ScheduleSchema = new Schema(
  {
    type: { type: String, enum: ["interval", "times", "anchor"], required: true },
    everyMin: Number,
    withinWorkHours: Boolean,
    times: { type: [String], default: undefined },
    days: { type: [Number], default: undefined },
    anchors: { type: [String], default: undefined },
    offsetMin: Number,
  },
  { _id: false },
);

const RoutineSchema = new Schema<IRoutine>(
  {
    userId: { type: String, default: null },
    guestId: { type: String, default: null },
    title: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: "⏰" },
    kind: { type: String, enum: ROUTINE_KINDS, default: "custom" },
    schedule: { type: ScheduleSchema, required: true },
    delivery: {
      sound: { type: Boolean, default: true },
      notification: { type: Boolean, default: true },
      deferDuringFocus: { type: Boolean, default: false },
      bypassQuietHours: { type: Boolean, default: false },
    },
    dailyGoal: { type: Number, default: null },
    enabled: { type: Boolean, default: true },
    presetKey: { type: String, default: null },
    lastTriggeredAt: { type: Date, default: null },
    snoozedUntil: { type: Date, default: null },
    nextFireAt: { type: Date, default: null },
  },
  { timestamps: true },
);

RoutineSchema.index({ userId: 1, createdAt: 1 });
RoutineSchema.index({ guestId: 1, createdAt: 1 });
// For the reminders worker: "enabled routines due before T".
RoutineSchema.index({ enabled: 1, nextFireAt: 1 });

RoutineSchema.pre("validate", function () {
  if (!this.userId && !this.guestId) {
    throw new Error("Routine must belong to a user or a guest");
  }
  if (this.userId && this.guestId) {
    throw new Error("Routine cannot belong to both user and guest");
  }
});

const Routine: Model<IRoutine> =
  (models.Routine as Model<IRoutine>) || model<IRoutine>("Routine", RoutineSchema);

export default Routine;
