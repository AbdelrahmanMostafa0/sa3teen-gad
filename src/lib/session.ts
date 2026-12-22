import { NextRequest, NextResponse } from "next/server";
import { generateToken } from "@/lib/jwt";
import SignIn from "@/lib/models/signIn";
import Task from "@/lib/models/task";

const THIRTY_DAYS = 60 * 60 * 24 * 30;
const ORDER_GAP = 10000;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/**
 * Moves the tasks a visitor created before signing in to their account.
 * They land above the account's existing tasks, in the same relative order.
 */
async function claimGuestTasks(guestId: string, userId: string) {
  const lowestGuest = await Task.findOne({ guestId }).sort({ order: 1 });
  if (!lowestGuest) return;

  const highestOwned = await Task.findOne({ userId }).sort({ order: -1 });
  const shift = highestOwned
    ? highestOwned.order + ORDER_GAP - lowestGuest.order
    : 0;

  await Task.updateMany(
    { guestId },
    { $set: { userId, guestId: null }, $inc: { order: shift } },
  );
}

interface SessionUser {
  _id: { toString(): string };
  email: string;
  fullName: string;
}

/** Adds the auth cookie to a successful login, records it and claims any guest tasks. */
export async function startSession(
  req: NextRequest,
  response: NextResponse,
  user: SessionUser,
) {
  const userId = user._id.toString();

  response.cookies.set({
    ...cookieOptions,
    name: "token",
    value: generateToken({
      userId,
      email: user.email,
      fullName: user.fullName,
    }),
    maxAge: THIRTY_DAYS,
  });

  try {
    await SignIn.create({ userId });
  } catch (error) {
    // Only a statistic, so it must never stop someone from signing in.
    console.error("Failed to record the sign-in:", error);
  }

  const guestId = req.cookies.get("guestId")?.value;
  if (guestId) {
    try {
      await claimGuestTasks(guestId, userId);
      response.cookies.set({ ...cookieOptions, name: "guestId", value: "", maxAge: 0 });
    } catch (error) {
      // Signing in matters more. The cookie stays, so the next login retries.
      console.error("Failed to claim guest tasks:", error);
    }
  }

  return response;
}

export function endSession(response: NextResponse) {
  response.cookies.set({ ...cookieOptions, name: "token", value: "", maxAge: 0 });
  return response;
}
