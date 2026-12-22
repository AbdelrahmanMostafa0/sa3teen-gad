/**
 * Timer rules as plain functions: no React, Redux or browser APIs, so they can
 * be tested directly and reused (by a browser extension, for example).
 *
 * A running timer stores the moment it ends. Time left is always derived from
 * the clock, so throttled tabs, reloads and sleep can't make it drift.
 */
export type TimerMode = "focus" | "shortBreak" | "longBreak";
export type TimerStatus = "idle" | "running" | "paused";

export const FOCUS_PER_CYCLE = 4;

export interface TimerCore {
  mode: TimerMode;
  status: TimerStatus;
  /** Identifies one start-to-finish run, even before the server knows it. */
  runId: string | null;
  durationMs: number;
  endsAt: number | null;
  /** Time left when it last started, resumed or paused. */
  remainingMs: number;
  /** Focus sessions finished since the last long break. */
  focusStreak: number;
  /** Local day (YYYY-MM-DD) the streak belongs to. */
  streakDay: string;
}

export const initialTimer: TimerCore = {
  mode: "focus",
  status: "idle",
  runId: null,
  durationMs: 0,
  endsAt: null,
  remainingMs: 0,
  focusStreak: 0,
  streakDay: "",
};

export const localDay = (now: number) => {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const timeLeft = (timer: TimerCore, now: number) => {
  if (timer.status === "running" && timer.endsAt !== null) {
    // The screen's `now` can be a moment older than the start, which would show
    // 25:01 for a 25:00 timer. A running timer never has more than it began with.
    return Math.min(timer.remainingMs, Math.max(0, timer.endsAt - now));
  }
  return timer.remainingMs;
};

export const isExpired = (timer: TimerCore, now: number) =>
  timer.status === "running" && timeLeft(timer, now) === 0;

const idle = { status: "idle", runId: null, endsAt: null, remainingMs: 0, durationMs: 0 } as const;

/** The streak starts over on a new day. */
const streakToday = (timer: TimerCore, now: number) =>
  timer.streakDay === localDay(now) ? timer.focusStreak : 0;

export const startTimer = (
  timer: TimerCore,
  { minutes, now, runId }: { minutes: number; now: number; runId: string },
): TimerCore => {
  const durationMs = minutes * 60_000;
  return {
    ...timer,
    status: "running",
    runId,
    durationMs,
    endsAt: now + durationMs,
    remainingMs: durationMs,
    focusStreak: streakToday(timer, now),
    streakDay: localDay(now),
  };
};

export const pauseTimer = (timer: TimerCore, now: number): TimerCore =>
  timer.status === "running"
    ? { ...timer, status: "paused", remainingMs: timeLeft(timer, now), endsAt: null }
    : timer;

export const resumeTimer = (timer: TimerCore, now: number): TimerCore =>
  timer.status === "paused"
    ? { ...timer, status: "running", endsAt: now + timer.remainingMs }
    : timer;

export const resetTimer = (timer: TimerCore): TimerCore => ({ ...timer, ...idle });

export const switchMode = (timer: TimerCore, mode: TimerMode): TimerCore => ({
  ...timer,
  ...idle,
  mode,
});

/** Ends the run and selects (without starting) what comes next. */
export const finishTimer = (timer: TimerCore, now: number): TimerCore => {
  const streak = streakToday(timer, now);
  const next = { ...timer, ...idle, streakDay: localDay(now) };

  if (timer.mode === "focus") {
    const focusStreak = streak + 1;
    return {
      ...next,
      focusStreak,
      mode: focusStreak >= FOCUS_PER_CYCLE ? "longBreak" : "shortBreak",
    };
  }
  return {
    ...next,
    mode: "focus",
    // A long break closes the cycle, and so does a full one that skipped it.
    focusStreak:
      timer.mode === "longBreak" || streak >= FOCUS_PER_CYCLE ? 0 : streak,
  };
};

/** Rounds up, so a fresh timer shows its full length and 0:00 means done. */
export const formatClock = (ms: number) => {
  const seconds = Math.ceil(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
};
