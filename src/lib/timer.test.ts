import { describe, expect, it } from "vitest";
import {
  finishTimer, formatClock, initialTimer, isExpired, pauseTimer, resetTimer,
  resumeTimer, startTimer, switchMode, timeLeft, TimerCore,
} from "./timer";

const noon = new Date(2026, 11, 22, 12).getTime();
const min = 60_000;
const start = (timer: TimerCore = initialTimer, now = noon) =>
  startTimer(timer, { minutes: 25, now, runId: "r" });

describe("time left", () => {
  it("follows the clock however rarely it is checked", () => {
    expect(timeLeft(start(), noon + 7 * min)).toBe(18 * min);
  });
  it("expires while the app is closed", () => {
    expect(isExpired(start(), noon + 25 * min - 1)).toBe(false);
    expect(isExpired(start(), noon + 300 * min)).toBe(true);
    expect(timeLeft(start(), noon + 300 * min)).toBe(0);
  });
  it("does not count paused time", () => {
    const paused = pauseTimer(start(), noon + 5 * min);
    expect(timeLeft(paused, noon + 60 * min)).toBe(20 * min);
    expect(isExpired(paused, noon + 60 * min)).toBe(false);
    const resumed = resumeTimer(paused, noon + 60 * min);
    expect(timeLeft(resumed, noon + 70 * min)).toBe(10 * min);
  });
  it("never shows more than it started or resumed with", () => {
    // The screen's clock lags the click by up to one tick.
    expect(formatClock(timeLeft(start(), noon - 200))).toBe("25:00");
    const paused = pauseTimer(start(), noon + 5 * min);
    const resumed = resumeTimer(paused, noon + 60 * min);
    expect(formatClock(timeLeft(resumed, noon + 60 * min - 200))).toBe("20:00");
  });
  it("ignores pause and resume when they don't apply", () => {
    expect(pauseTimer(initialTimer, noon)).toBe(initialTimer);
    const running = start();
    expect(resumeTimer(running, noon + min)).toBe(running);
  });
});

describe("cycle", () => {
  const focus = (timer: TimerCore, now = noon) => finishTimer(start({ ...timer, mode: "focus" }, now), now);

  it("gives a long break after the fourth focus session, then starts over", () => {
    let timer = initialTimer;
    for (let i = 1; i <= 3; i++) {
      timer = focus(timer);
      expect(timer).toMatchObject({ mode: "shortBreak", focusStreak: i, status: "idle" });
      timer = finishTimer(start(timer), noon);
      expect(timer).toMatchObject({ mode: "focus", focusStreak: i });
    }
    timer = focus(timer);
    expect(timer).toMatchObject({ mode: "longBreak", focusStreak: 4 });
    expect(finishTimer(start(timer), noon)).toMatchObject({ mode: "focus", focusStreak: 0 });
  });
  it("starts over on a new day", () => {
    const yesterday = focus(focus(focus(initialTimer)));
    const tomorrow = noon + 24 * 60 * min;
    expect(focus(yesterday, tomorrow)).toMatchObject({ mode: "shortBreak", focusStreak: 1 });
  });
  it("keeps the streak on reset and mode switch", () => {
    const one = focus(initialTimer);
    expect(resetTimer(start(one)).focusStreak).toBe(1);
    expect(switchMode(start(one), "focus")).toMatchObject({ status: "idle", focusStreak: 1, runId: null });
  });
});

it("formats the clock", () => {
  expect(formatClock(25 * min)).toBe("25:00");
  expect(formatClock(25 * min - 1)).toBe("25:00");
  expect(formatClock(59_000)).toBe("00:59");
  expect(formatClock(1)).toBe("00:01");
  expect(formatClock(0)).toBe("00:00");
  expect(formatClock(120 * min)).toBe("120:00");
});
