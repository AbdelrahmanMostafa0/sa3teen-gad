import { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";
import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import connect from "@/lib/db";
import PomodoroSession from "@/lib/models/pomodoro";
import { createPomodoroSchema } from "@/lib/validators/pomodoro/pomodoro.validator";
import { IPomodoroSession } from "@/types/pomodoro";

type Context = { params: Promise<{ id: string }> };

const fail = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });

const toResponse = (session: IPomodoroSession) => ({
  id: session._id,
  type: session.type,
  duration: session.duration,
  startedAt: session.startedAt,
  endedAt: session.endedAt,
  completed: session.completed,
  terminated: session.isTerminated,
  totalPausedTime: session.totalPausedTime,
  timeSpent: session.timeSpent,
});

const openPause = (session: IPomodoroSession) => {
  const last = session.pauses[session.pauses.length - 1];
  return last && !last.end ? last : null;
};

/** Ends the running pause, if any, and adds it to the paused total. */
const closePause = (session: IPomodoroSession, now: Date) => {
  const pause = openPause(session);
  if (!pause) return false;
  pause.end = now;
  session.totalPausedTime += (now.getTime() - pause.start.getTime()) / 60000;
  return true;
};

/** Whole minutes actually worked, never more than the planned duration. */
const minutesSpent = (session: IPomodoroSession, now: Date) => {
  const pause = openPause(session);
  const until = pause ? pause.start : now;
  const elapsed =
    (until.getTime() - session.startedAt.getTime()) / 60000 -
    session.totalPausedTime;
  return Math.min(session.duration, Math.max(0, Math.floor(elapsed)));
};

export const createPomodoroHandler = async (req: AuthenticatedRequest) => {
  try {
    if (!req.user.userId) {
      return fail("يجب تسجيل الدخول لإنشاء جلسة بومودورو", 401);
    }

    const validation = createPomodoroSchema.safeParse(await req.json());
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

    await connect();

    const now = new Date();
    const session = await PomodoroSession.create({
      userId: req.user.userId,
      type: validation.data.type,
      duration: validation.data.duration,
      startedAt: now,
      lastPing: now,
    });

    return NextResponse.json(
      { success: true, session: toResponse(session) },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating Pomodoro session:", error);
    return fail("حدث خطأ أثناء إنشاء جلسة البومودورو", 500);
  }
};

/**
 * Loads the caller's open session, applies `change` and saves it.
 * `change` returns an error message to reject the update.
 */
const updateSession =
  (change: (session: IPomodoroSession, now: Date) => string | void) =>
  async (req: AuthenticatedRequest, context?: Context) => {
    try {
      if (!req.user.userId) return fail("يجب تسجيل الدخول أولاً", 401);

      const { id } = await context!.params;
      if (!isValidObjectId(id)) {
        return fail("جلسة البومودورو غير موجودة", 404);
      }

      await connect();
      const session = await PomodoroSession.findById(id);

      if (!session) return fail("جلسة البومودورو غير موجودة", 404);
      if (session.userId !== req.user.userId) {
        return fail("لا يمكن تحديث جلسة البومودورو", 403);
      }
      if (session.completed) return fail("جلسة البومودورو مكتملة", 400);

      const now = new Date();
      const problem = change(session, now);
      if (problem) return fail(problem, 400);

      session.lastPing = now;
      await session.save();

      return NextResponse.json(
        { success: true, session: toResponse(session) },
        { status: 200 },
      );
    } catch (error) {
      console.error("Error updating Pomodoro session:", error);
      return fail("حدث خطأ أثناء تحديث جلسة البومودورو", 500);
    }
  };

export const pingPomodoroHandler = updateSession((session, now) => {
  session.timeSpent = minutesSpent(session, now);
});

export const pausePomodoroHandler = updateSession((session, now) => {
  if (openPause(session)) return "جلسة البومودورو متوقفة بالفعل";
  session.timeSpent = minutesSpent(session, now);
  session.pauses.push({ start: now });
});

export const resumePomodoroHandler = updateSession((session, now) => {
  if (!closePause(session, now)) return "جلسة البومودورو تعمل بالفعل";
  session.timeSpent = minutesSpent(session, now);
});

export const completePomodoroHandler = updateSession((session, now) => {
  closePause(session, now);
  session.completed = true;
  session.endedAt = now;
  session.timeSpent = session.duration;
});

export const terminatePomodoroHandler = updateSession((session, now) => {
  closePause(session, now);
  session.completed = true;
  session.isTerminated = true;
  session.endedAt = now;
  session.timeSpent = minutesSpent(session, now);
});

const DAY = 24 * 60 * 60 * 1000;

/**
 * The user's midnight, sent by the client because the server runs in UTC.
 * Anything missing or not within the last two days falls back to server time.
 */
const startOfDay = (since: string | null) => {
  const parsed = since ? new Date(since) : null;
  const age = parsed ? Date.now() - parsed.getTime() : NaN;
  if (parsed && age >= 0 && age <= 2 * DAY) return parsed;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

export const getTodayStatsHandler = async (req: AuthenticatedRequest) => {
  try {
    if (!req.user.userId) {
      return fail("يجب تسجيل الدخول لعرض إحصائيات بومودورو", 401);
    }

    await connect();

    const { searchParams } = new URL(req.url);
    const since = startOfDay(searchParams.get("since"));
    const runningId = searchParams.get("running");

    // Sessions abandoned by closing the app never get completed, but their
    // pings recorded real time. Only the one still running is left out.
    const sessions = await PomodoroSession.find({
      userId: req.user.userId,
      startedAt: { $gte: since },
      ...(runningId && isValidObjectId(runningId)
        ? { _id: { $ne: runningId } }
        : {}),
    }).select("type timeSpent duration completed isTerminated");

    const breakdown: Record<string, { count: number; timeSpent: number }> = {
      focus: { count: 0, timeSpent: 0 },
      shortBreak: { count: 0, timeSpent: 0 },
      longBreak: { count: 0, timeSpent: 0 },
    };

    for (const session of sessions) {
      const entry = breakdown[session.type];
      entry.timeSpent += Math.min(session.timeSpent || 0, session.duration);
      if (session.completed && !session.isTerminated) entry.count += 1;
    }

    const entries = Object.values(breakdown);
    return NextResponse.json({
      success: true,
      data: {
        totalTimeSpent: entries.reduce((sum, e) => sum + e.timeSpent, 0),
        totalSessions: entries.reduce((sum, e) => sum + e.count, 0),
        date: since.toISOString(),
        breakdown,
      },
    });
  } catch (error) {
    console.error("Error fetching today's Pomodoro stats:", error);
    return fail("حدث خطأ أثناء جلب إحصائيات البومودورو", 500);
  }
};
