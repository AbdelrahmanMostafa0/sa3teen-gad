import { describe, expect, it } from "vitest";
import { allowedRanges, nextFireAt, upcomingFires } from "./engine";
import type { DailyPrayerTimes, RoutineSchedule, ScheduleContext } from "./types";

// January 2026 in Cairo is UTC+2. Jan 4 = Sunday, Jan 5 = Monday,
// Jan 8 = Thursday, Jan 9 = Friday.
const cairo = (day: number, hhmm: string) =>
  new Date(`2026-01-${String(day).padStart(2, "0")}T${hhmm}:00+02:00`);

const PRAYERS: DailyPrayerTimes = {
  Fajr: "05:20",
  Dhuhr: "12:00",
  Asr: "15:00",
  Maghrib: "17:15",
  Isha: "18:40",
};

function ctx(overrides: Partial<ScheduleContext> = {}): ScheduleContext {
  return {
    timezone: "Africa/Cairo",
    workSchedule: { enabled: true, days: [0, 1, 2, 3, 4], start: "09:00", end: "17:00" },
    quietHours: { enabled: true, start: "23:00", end: "07:00" },
    prayerTimes: () => PRAYERS,
    ...overrides,
  };
}

const interval = (everyMin: number, withinWorkHours = true): RoutineSchedule => ({
  type: "interval",
  everyMin,
  withinWorkHours,
});

describe("interval schedules", () => {
  it("fires one interval after the last trigger inside work hours", () => {
    const t = nextFireAt(interval(30), ctx(), cairo(5, "10:00"), {
      lastTriggeredAt: cairo(5, "09:50"),
    });
    expect(t).toEqual(cairo(5, "10:20"));
  });

  it("counts from now when it never fired", () => {
    expect(nextFireAt(interval(30), ctx(), cairo(5, "10:00"))).toEqual(cairo(5, "10:30"));
  });

  it("fires immediately when overdue instead of bursting", () => {
    const t = nextFireAt(interval(30), ctx(), cairo(5, "10:00"), {
      lastTriggeredAt: cairo(5, "09:10"),
    });
    expect(t).toEqual(cairo(5, "10:00"));
  });

  it("waits one interval after the workday starts", () => {
    expect(nextFireAt(interval(30), ctx(), cairo(5, "07:30"))).toEqual(cairo(5, "09:30"));
  });

  it("rolls over to the next workday at the end of the day", () => {
    const t = nextFireAt(interval(30), ctx(), cairo(5, "16:50"), {
      lastTriggeredAt: cairo(5, "16:40"),
    });
    expect(t).toEqual(cairo(6, "09:30"));
  });

  it("skips non-working days", () => {
    // Thursday evening -> Sunday morning (Fri/Sat off)
    const t = nextFireAt(interval(30), ctx(), cairo(8, "16:50"), {
      lastTriggeredAt: cairo(8, "16:40"),
    });
    expect(t).toEqual(cairo(11, "09:30"));
  });

  it("respects quiet hours outside work hours", () => {
    const t = nextFireAt(interval(30, false), ctx(), cairo(5, "22:50"), {
      lastTriggeredAt: cairo(5, "22:40"),
    });
    expect(t).toEqual(cairo(6, "07:30"));
  });

  it("can bypass quiet hours", () => {
    const t = nextFireAt(interval(30, false), ctx(), cairo(5, "22:50"), {
      lastTriggeredAt: cairo(5, "22:40"),
      bypassQuietHours: true,
    });
    expect(t).toEqual(cairo(5, "23:10"));
  });

  it("treats an overnight shift as one continuous window", () => {
    const night = ctx({
      workSchedule: { enabled: true, days: [1], start: "22:00", end: "06:00" },
      quietHours: { enabled: false, start: "23:00", end: "07:00" },
    });
    // Crosses midnight without restarting the interval
    expect(
      nextFireAt(interval(60), night, cairo(5, "23:40"), {
        lastTriggeredAt: cairo(5, "23:30"),
      }),
    ).toEqual(cairo(6, "00:30"));

    // After the shift ends -> next Monday's shift, one interval in
    expect(
      nextFireAt(interval(60), night, cairo(6, "05:40"), {
        lastTriggeredAt: cairo(6, "05:30"),
      }),
    ).toEqual(cairo(12, "23:00"));
  });

  it("returns null when the window is shorter than the interval", () => {
    const short = ctx({
      workSchedule: { enabled: true, days: [0, 1, 2, 3, 4], start: "09:00", end: "09:20" },
    });
    expect(nextFireAt(interval(30), short, cairo(5, "08:00"))).toBeNull();
  });

  it("uses the whole day when work hours are disabled", () => {
    const off = ctx({
      workSchedule: { enabled: false, days: [], start: "09:00", end: "17:00" },
    });
    // Friday, within-work-hours routine still fires because the schedule is off
    expect(nextFireAt(interval(30), off, cairo(9, "12:00"))).toEqual(cairo(9, "12:30"));
  });
});

describe("times schedules", () => {
  const daily: RoutineSchedule = { type: "times", times: ["20:00", "08:00"], days: [] };

  it("picks the next slot today, then tomorrow", () => {
    expect(nextFireAt(daily, ctx(), cairo(5, "10:00"))).toEqual(cairo(5, "20:00"));
    expect(nextFireAt(daily, ctx(), cairo(5, "21:00"))).toEqual(cairo(6, "08:00"));
  });

  it("is strictly after `after`", () => {
    expect(nextFireAt(daily, ctx(), cairo(5, "20:00"))).toEqual(cairo(6, "08:00"));
  });

  it("supports weekly slots (Friday Al-Kahf)", () => {
    const kahf: RoutineSchedule = { type: "times", times: ["10:00"], days: [5] };
    expect(nextFireAt(kahf, ctx(), cairo(5, "12:00"))).toEqual(cairo(9, "10:00"));
    // Same Friday after 10:00 -> next Friday
    expect(nextFireAt(kahf, ctx(), cairo(9, "10:30"))).toEqual(cairo(16, "10:00"));
  });

  it("drops slots inside quiet hours unless bypassed", () => {
    const early: RoutineSchedule = { type: "times", times: ["06:00"], days: [] };
    expect(nextFireAt(early, ctx(), cairo(5, "10:00"))).toBeNull();
    expect(
      nextFireAt(early, ctx(), cairo(5, "10:00"), { bypassQuietHours: true }),
    ).toEqual(cairo(6, "06:00"));
  });
});

describe("anchor schedules", () => {
  const preAdhan: RoutineSchedule = {
    type: "anchor",
    anchors: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
    offsetMin: -10,
    days: [],
  };

  it("fires before the next prayer", () => {
    expect(nextFireAt(preAdhan, ctx(), cairo(5, "12:30"))).toEqual(cairo(5, "14:50"));
  });

  it("rolls to tomorrow's Fajr when bypassing quiet hours", () => {
    expect(
      nextFireAt(preAdhan, ctx(), cairo(5, "18:35"), { bypassQuietHours: true }),
    ).toEqual(cairo(6, "05:10"));
  });

  it("skips Fajr inside quiet hours when not bypassed", () => {
    expect(nextFireAt(preAdhan, ctx(), cairo(5, "18:35"))).toEqual(cairo(6, "11:50"));
  });

  it("returns null when prayer times for upcoming days are unknown", () => {
    const todayOnly = ctx({
      prayerTimes: (key) => (key === "2026-01-05" ? PRAYERS : null),
    });
    expect(nextFireAt(preAdhan, todayOnly, cairo(5, "18:35"))).toBeNull();
  });

  it("handles offsets that cross midnight", () => {
    const late = ctx({ prayerTimes: () => ({ Isha: "23:30" }) });
    const afterIsha: RoutineSchedule = {
      type: "anchor",
      anchors: ["Isha"],
      offsetMin: 60,
      days: [],
    };
    expect(
      nextFireAt(afterIsha, late, cairo(5, "23:45"), { bypassQuietHours: true }),
    ).toEqual(cairo(6, "00:30"));
  });

  it("anchors to the end of the workday", () => {
    const wrapUp: RoutineSchedule = {
      type: "anchor",
      anchors: ["workEnd"],
      offsetMin: -15,
      days: [],
    };
    expect(nextFireAt(wrapUp, ctx(), cairo(5, "10:00"))).toEqual(cairo(5, "16:45"));
    // Thursday after work -> Sunday
    expect(nextFireAt(wrapUp, ctx(), cairo(8, "17:00"))).toEqual(cairo(11, "16:45"));
  });

  it("filters by the anchor's weekday", () => {
    const fridayDhuhr: RoutineSchedule = {
      type: "anchor",
      anchors: ["Dhuhr"],
      offsetMin: -30,
      days: [5],
    };
    expect(nextFireAt(fridayDhuhr, ctx(), cairo(5, "10:00"))).toEqual(cairo(9, "11:30"));
  });
});

describe("snooze", () => {
  it("overrides the regular schedule when sooner", () => {
    const t = nextFireAt(interval(30), ctx(), cairo(5, "10:00"), {
      lastTriggeredAt: cairo(5, "09:50"),
      snoozedUntil: cairo(5, "10:05"),
    });
    expect(t).toEqual(cairo(5, "10:05"));
  });

  it("is ignored once it has passed", () => {
    const t = nextFireAt(interval(30), ctx(), cairo(5, "10:00"), {
      lastTriggeredAt: cairo(5, "09:50"),
      snoozedUntil: cairo(5, "09:55"),
    });
    expect(t).toEqual(cairo(5, "10:20"));
  });
});

describe("daylight saving time", () => {
  const ny = (iso: string) => new Date(iso);
  const nyCtx = ctx({
    timezone: "America/New_York",
    quietHours: { enabled: false, start: "23:00", end: "07:00" },
  });

  it("moves a wall-clock time that doesn't exist forward", () => {
    // 2026-03-08 02:00 EST jumps to 03:00 EDT
    const t = nextFireAt(
      { type: "times", times: ["02:30"], days: [] },
      nyCtx,
      ny("2026-03-07T12:00:00-05:00"),
    );
    expect(t).toEqual(ny("2026-03-08T03:30:00-04:00"));
  });

  it("keeps intervals in real elapsed time across the jump", () => {
    const start = ny("2026-03-08T01:30:00-05:00");
    const t = nextFireAt(interval(60, false), nyCtx, start, { lastTriggeredAt: start });
    expect(t!.getTime() - start.getTime()).toBe(60 * 60_000);
    expect(t).toEqual(ny("2026-03-08T03:30:00-04:00"));
  });
});

describe("upcomingFires", () => {
  it("chains fires and rolls over the workday", () => {
    expect(upcomingFires(interval(120), ctx(), cairo(5, "09:00"), 4)).toEqual([
      cairo(5, "11:00"),
      cairo(5, "13:00"),
      cairo(5, "15:00"),
      cairo(6, "11:00"),
    ]);
  });

  it("stops early when the schedule never fires", () => {
    const early: RoutineSchedule = { type: "times", times: ["06:00"], days: [] };
    expect(upcomingFires(early, ctx(), cairo(5, "10:00"), 5)).toEqual([]);
  });
});

describe("allowedRanges", () => {
  it("subtracts quiet hours from the day", () => {
    const ranges = allowedRanges(
      ctx(),
      cairo(5, "12:00"),
      { withinWorkHours: false, bypassQuietHours: false },
      1,
    );
    expect(ranges).toContainEqual({
      start: cairo(5, "07:00").getTime(),
      end: cairo(5, "23:00").getTime(),
    });
  });
});
