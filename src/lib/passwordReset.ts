import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import PasswordReset from "@/lib/models/passwordReset";
import User from "@/lib/models/user";

export const RESET_MINUTES = 30;
const RESEND_AFTER_MS = 60_000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Makes a one-time token for the account behind an email. Returns null when
 * there is no such account, or when it got a link less than a minute ago.
 */
export const createReset = async (email: string, now = Date.now()) => {
  const user = await User.findOne({ email });
  if (!user) return null;

  const userId = user._id.toString();
  const recent = await PasswordReset.exists({
    userId,
    createdAt: { $gt: new Date(now - RESEND_AFTER_MS) },
  });
  if (recent) return null;

  const token = randomBytes(32).toString("base64url");
  await PasswordReset.findOneAndUpdate(
    { userId },
    {
      tokenHash: hash(token),
      createdAt: new Date(now),
      expiresAt: new Date(now + RESET_MINUTES * 60_000),
    },
    { upsert: true },
  );
  return { token, userId, name: user.fullName as string };
};

/** Lets the person ask again right away, for when the email never left. */
export const cancelReset = (userId: string) => PasswordReset.deleteOne({ userId });

/** Uses up a token and saves the new password. Returns the user, or null. */
export const spendReset = async (token: string, password: string, now = Date.now()) => {
  const hashed = await bcrypt.hash(password, 10);
  // Found and deleted in one step, so a link can't be used twice.
  const reset = await PasswordReset.findOneAndDelete({
    tokenHash: hash(token),
    expiresAt: { $gt: new Date(now) },
  });
  if (!reset) return null;
  return User.findByIdAndUpdate(
    reset.userId,
    { password: hashed, lastLoginAt: new Date(now) },
    { new: true },
  );
};
