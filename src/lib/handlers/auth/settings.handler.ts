import { NextResponse } from "next/server";
import Settings from "@/lib/models/settings";
import { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";
import connect from "@/lib/db";
import { z } from "zod";
import type { AuthId } from "@/lib/auth-context";
import {
  getOrCreateSettings,
  loadScheduleContext,
  refreshNextFireAt,
} from "@/lib/handlers/routines/routines.service";
import { CALCULATION_METHODS } from "@/shared/prayer/prayerTimes";
import {
  quietHoursSchema,
  timezoneSchema,
  workScheduleSchema,
} from "@/shared/routines/schema";

export async function getSettings(req: AuthenticatedRequest) {
  try {
    await connect();
    const { userId, guestId } = req.user;

    const query = (userId ? { userId } : { guestId }) as AuthId;
    const settings = await getOrCreateSettings(query);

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

    delete body._id;
    delete body.userId;
    delete body.guestId;
    delete body.createdAt;
    delete body.updatedAt;
    delete body.routinesSeededAt;

    const parsed = schedulingSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "البيانات المدخلة غير صحيحة",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }
    Object.assign(body, parsed.data);

    const query = (userId ? { userId } : { guestId }) as AuthId;
    const update = await buildLocationUpdate(query, body);

    const settings = await Settings.findOneAndUpdate(
      query,
      { $set: update },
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

    if (SCHEDULING_KEYS.some((key) => key in body)) {
      // Keep the stored nextFireAt (used by the reminders worker) in sync.
      const { ctx } = await loadScheduleContext(query);
      await refreshNextFireAt(query, ctx);
    }

    return NextResponse.json(settings, { status: 200 });
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

// Settings that change when routines fire.
const SCHEDULING_KEYS = ["timezone", "workSchedule", "quietHours", "location"];

const schedulingSettingsSchema = z
  .object({
    timezone: timezoneSchema.nullable(),
    workSchedule: workScheduleSchema,
    quietHours: quietHoursSchema,
    location: z
      .object({
        country: z.string().trim().min(1).max(3),
        city: z.string().trim().min(1).max(120),
        method: z.enum(CALCULATION_METHODS).nullable().optional(),
      })
      .strip(),
  })
  .partial();

/**
 * Coordinates are owned by the server (geocoded from city/country). Location
 * is written field by field so stored coordinates survive unless the city or
 * country actually changed.
 */
async function buildLocationUpdate(query: AuthId, body: Record<string, unknown>) {
  const { location, ...rest } = body as {
    location?: { country: string; city: string; method?: string | null };
  };
  if (!location) return rest;

  const current = await Settings.findOne(query).select("location").lean<{
    location?: { country?: string; city?: string };
  }>();
  const moved =
    current?.location?.country !== location.country || current?.location?.city !== location.city;

  return {
    ...rest,
    "location.country": location.country,
    "location.city": location.city,
    ...(location.method !== undefined && { "location.method": location.method }),
    ...(moved && { "location.latitude": null, "location.longitude": null }),
  };
}
