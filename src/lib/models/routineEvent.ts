import { Schema, Types, model, models, type Model } from "mongoose";
import { EVENT_STATUSES, type RoutineEventStatus } from "@/shared/routines/schema";

export interface IRoutineEvent {
  _id: Types.ObjectId;
  routineId: Types.ObjectId;
  userId?: string | null;
  guestId?: string | null;
  status: RoutineEventStatus;
  /** The fire time this event belongs to; null for manual logs ("+1 glass"). */
  scheduledFor: Date | null;
  firedAt: Date;
  respondedAt: Date | null;
  /** "yyyy-MM-dd" in the user's zone at fire time, for daily stats. */
  localDate: string;
  createdAt: Date;
  updatedAt: Date;
}

const RoutineEventSchema = new Schema<IRoutineEvent>(
  {
    routineId: { type: Schema.Types.ObjectId, ref: "Routine", required: true, index: true },
    userId: { type: String, default: null },
    guestId: { type: String, default: null },
    status: { type: String, enum: EVENT_STATUSES, required: true },
    scheduledFor: { type: Date, default: null },
    firedAt: { type: Date, required: true },
    respondedAt: { type: Date, default: null },
    localDate: { type: String, required: true },
  },
  { timestamps: true },
);

// One event per scheduled fire, so two open tabs (or the worker and a tab)
// can't both deliver the same reminder. Manual logs have no scheduledFor.
RoutineEventSchema.index(
  { routineId: 1, scheduledFor: 1 },
  { unique: true, partialFilterExpression: { scheduledFor: { $type: "date" } } },
);
RoutineEventSchema.index({ userId: 1, localDate: 1 });
RoutineEventSchema.index({ guestId: 1, localDate: 1 });

const RoutineEvent: Model<IRoutineEvent> =
  (models.RoutineEvent as Model<IRoutineEvent>) ||
  model<IRoutineEvent>("RoutineEvent", RoutineEventSchema);

export default RoutineEvent;
