import { Schema, model, models, type Model } from "mongoose";

export interface IPushSubscription {
  _id: string;
  userId?: string | null;
  guestId?: string | null;
  /** Push service URL; unique per browser profile. */
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent: string | null;
  lastSuccessAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    userId: { type: String, default: null, index: true },
    guestId: { type: String, default: null, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String, default: null },
    lastSuccessAt: { type: Date, default: null },
  },
  { timestamps: true },
);

PushSubscriptionSchema.pre("validate", function () {
  if (!this.userId && !this.guestId) {
    throw new Error("Push subscription must belong to a user or a guest");
  }
  if (this.userId && this.guestId) {
    throw new Error("Push subscription cannot belong to both user and guest");
  }
});

const PushSubscription: Model<IPushSubscription> =
  (models.PushSubscription as Model<IPushSubscription>) ||
  model<IPushSubscription>("PushSubscription", PushSubscriptionSchema);

export default PushSubscription;
