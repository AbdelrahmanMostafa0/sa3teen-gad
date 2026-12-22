import { NextResponse } from "next/server";
import Settings from "@/lib/models/settings";
import { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";
import connect from "@/lib/db";
import {
  toDottedPaths,
  updateSettingsSchema,
} from "@/lib/validators/settings/settings.validator";

export async function getSettings(req: AuthenticatedRequest) {
  try {
    await connect();
    const { userId, guestId } = req.user;

    const query = userId ? { userId } : { guestId };

    let settings = await Settings.findOne(query);

    if (!settings) {
      settings = await Settings.create(query);
    }

    return NextResponse.json(settings, { status: 200 });
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function updateSettings(req: AuthenticatedRequest) {
  try {
    await connect();

    const { userId, guestId } = req.user;
    const body = await req.json();

    const validation = updateSettingsSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "البيانات المدخلة غير صحيحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const query = userId ? { userId } : { guestId };

    const settings = await Settings.findOneAndUpdate(
      query,
      { $set: toDottedPaths(validation.data) },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      },
    );
    if (!settings) {
      return NextResponse.json(
        { success: false, message: "فشل تحديث البيانات" },
        { status: 500 },
      );
    }
    return NextResponse.json(settings, { status: 200 });
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
