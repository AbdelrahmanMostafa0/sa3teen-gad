import { NextResponse } from "next/server";
import { endSession } from "@/lib/session";

// The auth cookie is httpOnly, so only the server can clear it.
export const POST = async () =>
  endSession(NextResponse.json({ success: true }));
