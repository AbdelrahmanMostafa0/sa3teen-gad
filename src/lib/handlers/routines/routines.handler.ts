import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import type { z } from "zod";
import connect from "@/lib/db";
import { getAuthContext, isOwner, type AuthId } from "@/lib/auth-context";
import { logger } from "@/lib/logger";
import type { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";
import Routine from "@/lib/models/routine";
import RoutineEvent from "@/lib/models/routineEvent";
import { routineNextFire } from "@/shared/routines/next";
import {
  createEventSchema,
  createRoutineSchema,
  respondEventSchema,
  updateRoutineSchema,
} from "@/shared/routines/schema";
import { MINUTE_MS, localDateKey } from "@/shared/schedule";
import {
  eventResponse,
  loadScheduleContext,
  prayerTimesWindow,
  routineResponse,
  seedRoutinesIfNeeded,
  todayProgress,
} from "./routines.service";

type IdParams = { params: Promise<{ id: string }> };
type EventParams = { params: Promise<{ id: string; eventId: string }> };

function invalid(error: z.ZodError) {
  return NextResponse.json(
    {
      success: false,
      message: "البيانات المدخلة غير صحيحة",
      errors: error.flatten().fieldErrors,
    },
    { status: 400 },
  );
}

const notFound = () =>
  NextResponse.json({ success: false, message: "الروتين غير موجود" }, { status: 404 });

function serverError(err: unknown, action: string) {
  logger.error({ err, action }, "routine operation failed");
  return NextResponse.json({ success: false, message: "حدث خطأ ما" }, { status: 500 });
}

async function readJson(req: AuthenticatedRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

async function findOwnedRoutine(id: string, authId: AuthId) {
  if (!isValidObjectId(id)) return null;
  const routine = await Routine.findById(id);
  return isOwner(routine, authId) ? routine : null;
}

/** GET /api/routines: the user's routines (seeded on first visit) plus today's progress. */
export const listRoutinesHandler = async (req: AuthenticatedRequest) => {
  try {
    const { authId } = getAuthContext(req);
    await connect();
    const { ctx } = await loadScheduleContext(authId, req.headers.get("x-timezone"));
    await seedRoutinesIfNeeded(authId, ctx);

    const now = new Date();
    const [routines, today] = await Promise.all([
      Routine.find(authId).sort({ createdAt: 1 }),
      todayProgress(authId, ctx, now),
    ]);

    return NextResponse.json({
      success: true,
      timezone: ctx.timezone,
      routines: routines.map((r) => {
        // Serve a fresh value; the stored one is refreshed on every write.
        r.nextFireAt = routineNextFire(r, ctx, now);
        return routineResponse(r);
      }),
      today,
      prayerTimes: prayerTimesWindow(ctx, now),
    });
  } catch (err) {
    return serverError(err, "list");
  }
};

/** GET /api/routines/today */
export const todayHandler = async (req: AuthenticatedRequest) => {
  try {
    const { authId } = getAuthContext(req);
    await connect();
    const { ctx } = await loadScheduleContext(authId);
    return NextResponse.json({ success: true, today: await todayProgress(authId, ctx) });
  } catch (err) {
    return serverError(err, "today");
  }
};

/** POST /api/routines */
export const createRoutineHandler = async (req: AuthenticatedRequest) => {
  try {
    const parsed = createRoutineSchema.safeParse(await readJson(req));
    if (!parsed.success) return invalid(parsed.error);

    const { authId } = getAuthContext(req);
    await connect();
    const { ctx } = await loadScheduleContext(authId);

    const routine = await Routine.create({
      ...parsed.data,
      ...authId,
      nextFireAt: routineNextFire(parsed.data, ctx),
    });

    return NextResponse.json(
      { success: true, routine: routineResponse(routine) },
      { status: 201 },
    );
  } catch (err) {
    return serverError(err, "create");
  }
};

/** PATCH /api/routines/[id] */
export const updateRoutineHandler = async (req: AuthenticatedRequest, context?: IdParams) => {
  try {
    const { id } = await context!.params;
    const parsed = updateRoutineSchema.safeParse(await readJson(req));
    if (!parsed.success) return invalid(parsed.error);

    const { authId } = getAuthContext(req);
    await connect();
    const routine = await findOwnedRoutine(id, authId);
    if (!routine) return notFound();

    routine.set(parsed.data);
    const { ctx } = await loadScheduleContext(authId);
    routine.nextFireAt = routineNextFire(routine, ctx);
    await routine.save();

    return NextResponse.json({ success: true, routine: routineResponse(routine) });
  } catch (err) {
    return serverError(err, "update");
  }
};

/** DELETE /api/routines/[id]: removes the routine and its history. */
export const deleteRoutineHandler = async (req: AuthenticatedRequest, context?: IdParams) => {
  try {
    const { id } = await context!.params;
    const { authId } = getAuthContext(req);
    await connect();
    const routine = await findOwnedRoutine(id, authId);
    if (!routine) return notFound();

    await Promise.all([routine.deleteOne(), RoutineEvent.deleteMany({ routineId: routine._id })]);
    return NextResponse.json({ success: true, id });
  } catch (err) {
    return serverError(err, "delete");
  }
};

/**
 * POST /api/routines/[id]/events
 *
 * `pending` / `missed`: the scheduler fired (or missed) the reminder due at
 * `scheduledFor`. Deduplicated on (routineId, scheduledFor), so when several
 * tabs fire the same reminder only the first gets `deduped: false` and shows it.
 *
 * `done` / `skipped` without scheduledFor: a manual log, e.g. "+1 glass".
 */
export const createEventHandler = async (req: AuthenticatedRequest, context?: IdParams) => {
  try {
    const { id } = await context!.params;
    const parsed = createEventSchema.safeParse(await readJson(req));
    if (!parsed.success) return invalid(parsed.error);
    const { status, scheduledFor } = parsed.data;

    const { authId } = getAuthContext(req);
    await connect();
    const routine = await findOwnedRoutine(id, authId);
    if (!routine) return notFound();

    const { ctx } = await loadScheduleContext(authId);
    const now = new Date();
    const localDate = localDateKey(ctx.timezone, now);
    const fired = status === "pending" || status === "missed";

    let deduped = false;
    let event;
    if (fired && scheduledFor) {
      try {
        const result = await RoutineEvent.updateOne(
          { routineId: routine._id, scheduledFor },
          {
            $setOnInsert: {
              ...authId,
              routineId: routine._id,
              scheduledFor,
              status,
              firedAt: now,
              localDate,
            },
          },
          { upsert: true },
        );
        deduped = result.upsertedCount === 0;
      } catch (err) {
        // Two upserts raced on the unique index: the other one won.
        if ((err as { code?: number }).code !== 11000) throw err;
        deduped = true;
      }
      event = await RoutineEvent.findOne({ routineId: routine._id, scheduledFor });
    } else {
      event = await RoutineEvent.create({
        ...authId,
        routineId: routine._id,
        status,
        scheduledFor: scheduledFor ?? null,
        firedAt: now,
        respondedAt: now,
        localDate,
      });
    }

    if (!deduped) {
      // A fire restarts interval timers; so does drinking water manually.
      if (fired || (status === "done" && routine.schedule.type === "interval")) {
        routine.lastTriggeredAt = now;
      }
      if (routine.snoozedUntil && routine.snoozedUntil <= now) routine.snoozedUntil = null;
      routine.nextFireAt = routineNextFire(routine, ctx, now);
      await routine.save();
    }

    return NextResponse.json(
      {
        success: true,
        deduped,
        event: event ? eventResponse(event) : null,
        routine: routineResponse(routine),
      },
      { status: deduped ? 200 : 201 },
    );
  } catch (err) {
    return serverError(err, "createEvent");
  }
};

/** PATCH /api/routines/[id]/events/[eventId]: done / skipped / snoozed from the reminder. */
export const respondEventHandler = async (req: AuthenticatedRequest, context?: EventParams) => {
  try {
    const { id, eventId } = await context!.params;
    const parsed = respondEventSchema.safeParse(await readJson(req));
    if (!parsed.success) return invalid(parsed.error);
    const { status, snoozeMinutes } = parsed.data;

    const { authId } = getAuthContext(req);
    await connect();
    const routine = await findOwnedRoutine(id, authId);
    if (!routine || !isValidObjectId(eventId)) return notFound();

    const event = await RoutineEvent.findOne({ _id: eventId, routineId: routine._id });
    if (!event) return notFound();
    if (event.status !== "pending") {
      return NextResponse.json(
        { success: false, message: "تم الرد على التذكير بالفعل", event: eventResponse(event) },
        { status: 409 },
      );
    }

    const now = new Date();
    event.status = status;
    event.respondedAt = now;

    if (status === "snoozed") {
      routine.snoozedUntil = new Date(now.getTime() + snoozeMinutes! * MINUTE_MS);
    } else if (status === "done" && routine.schedule.type === "interval") {
      routine.lastTriggeredAt = now;
    }

    const { ctx } = await loadScheduleContext(authId);
    routine.nextFireAt = routineNextFire(routine, ctx, now);
    await Promise.all([event.save(), routine.save()]);

    return NextResponse.json({
      success: true,
      event: eventResponse(event),
      routine: routineResponse(routine),
    });
  } catch (err) {
    return serverError(err, "respondEvent");
  }
};
