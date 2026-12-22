import { Schema, model, models } from "mongoose";

export interface IPasswordReset {
  userId: string;
  /** SHA-256 of the token in the email. The token itself is never stored. */
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

const PasswordResetSchema = new Schema<IPasswordReset>({
  // One open request per account: asking again replaces the older link.
  userId: { type: String, required: true, unique: true },
  tokenHash: { type: String, required: true, index: true },
  // MongoDB deletes the document by itself once it has expired.
  expiresAt: { type: Date, required: true, expires: 0 },
  createdAt: { type: Date, required: true },
});

const PasswordReset =
  models.PasswordReset ||
  model<IPasswordReset>("PasswordReset", PasswordResetSchema);

export default PasswordReset;
