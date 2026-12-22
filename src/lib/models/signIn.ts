import { Schema, model, models } from "mongoose";

/** One for each time someone signs in. Read by the private dashboard. */
export interface ISignIn {
  userId: string;
  at: Date;
}

const SignInSchema = new Schema<ISignIn>({
  userId: { type: String, required: true },
  at: { type: Date, required: true, default: Date.now },
});

SignInSchema.index({ userId: 1, at: -1 });

const SignIn = models.SignIn || model<ISignIn>("SignIn", SignInSchema);

export default SignIn;
