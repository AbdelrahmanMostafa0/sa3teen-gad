import { describe, expect, it } from "vitest";
import { describeSchedule, formatTime12Ar } from "./describe";
import { ROUTINE_PRESETS, routineFromPreset } from "./presets";
import { routineNextFire, scheduleContextFromSettings } from "./next";
import {
  createEventSchema,
  createRoutineSchema,
  respondEventSchema,
  updateRoutineSchema,
} from "./schema";
import { routinesFromLegacySettings } from "./seed";

describe("routine schemas", () => {
  it("fills defaults on create", () => {
    const r = createRoutineSchema.parse({
      title: "  Stretch ",
      schedule: { type: "interval", everyMin: 60, withinWorkHours: true },
    });
    expect(r).toMatchObject({
      title: "Stretch",
      icon: "⏰",
      kind: "custom",
      enabled: true,
      dailyGoal: null,
      presetKey: null,
    });
    expect(r.delivery.sound).toBe(true);
  });

  it("normalises days, times and anchors", () => {
    const r = createRoutineSchema.parse({
      title: "x",
      schedule: { type: "times", times: ["20:00", "08:00", "08:00"], days: [5, 1, 5] },
    });
    expect(r.schedule).toEqual({ type: "times", times: ["08:00", "20:00"], days: [1, 5] });
  });

  it("rejects bad times and out-of-range intervals", () => {
    const bad = (schedule: unknown) =>
      createRoutineSchema.safeParse({ title: "x", schedule }).success;
    expect(bad({ type: "times", times: ["25:00"], days: [] })).toBe(false);
    expect(bad({ type: "times", times: [], days: [] })).toBe(false);
    expect(bad({ type: "interval", everyMin: 2, withinWorkHours: true })).toBe(false);
    expect(bad({ type: "anchor", anchors: ["Sunset"], offsetMin: 0, days: [] })).toBe(false);
  });

  it("never injects defaults on update", () => {
    expect(updateRoutineSchema.parse({ enabled: false })).toEqual({ enabled: false });
    expect(updateRoutineSchema.safeParse({}).success).toBe(false);
    expect(updateRoutineSchema.safeParse({ userId: "x" }).success).toBe(false);
  });

  it("requires scheduledFor for fired events and minutes for snooze", () => {
    expect(createEventSchema.safeParse({ status: "pending" }).success).toBe(false);
    expect(
      createEventSchema.safeParse({ status: "pending", scheduledFor: "2026-01-05T10:00:00Z" })
        .success,
    ).toBe(true);
    expect(createEventSchema.safeParse({ status: "done" }).success).toBe(true);
    expect(respondEventSchema.safeParse({ status: "snoozed" }).success).toBe(false);
    expect(respondEventSchema.safeParse({ status: "snoozed", snoozeMinutes: 10 }).success).toBe(
      true,
    );
  });
});

describe("presets", () => {
  it("are all valid routines", () => {
    for (const preset of ROUTINE_PRESETS) {
      const routine = routineFromPreset(preset);
      expect(createRoutineSchema.safeParse(routine).success, preset.key).toBe(true);
    }
  });

  it("have unique keys", () => {
    const keys = ROUTINE_PRESETS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("clones so edits don't leak into the preset", () => {
    const r = routineFromPreset(ROUTINE_PRESETS[0]);
    r.delivery.sound = !r.delivery.sound;
    expect(routineFromPreset(ROUTINE_PRESETS[0]).delivery.sound).not.toBe(r.delivery.sound);
  });
});

describe("routinesFromLegacySettings", () => {
  it("keeps the user's old water and prayer configuration", () => {
    const [water, pre, atTime] = routinesFromLegacySettings({
      waterReminder: { enabled: true, interval: 20 },
      prayerReminder: {
        enabled: true,
        preReminderMinutes: 15,
        preReminderEnabled: true,
        atTimeReminderEnabled: false,
        perPrayer: { Fajr: { pre: false, atTime: true } },
      },
    });

    expect(water.enabled).toBe(true);
    expect(water.schedule).toEqual({ type: "interval", everyMin: 20, withinWorkHours: false });

    expect(pre.enabled).toBe(true);
    expect(pre.schedule).toMatchObject({
      anchors: ["Dhuhr", "Asr", "Maghrib", "Isha"],
      offsetMin: -15,
    });

    expect(atTime.enabled).toBe(false);
    for (const r of [water, pre, atTime]) {
      expect(createRoutineSchema.safeParse(r).success).toBe(true);
    }
  });

  it("disables prayer routines when the global switch is off", () => {
    const [, pre, atTime] = routinesFromLegacySettings({ prayerReminder: { enabled: false } });
    expect(pre.enabled).toBe(false);
    expect(atTime.enabled).toBe(false);
  });

  it("keeps a valid routine when every prayer was unticked", () => {
    const off = { pre: false, atTime: false };
    const [, pre] = routinesFromLegacySettings({
      prayerReminder: {
        enabled: true,
        perPrayer: { Fajr: off, Dhuhr: off, Asr: off, Maghrib: off, Isha: off },
      },
    });
    expect(pre.enabled).toBe(false);
    expect(createRoutineSchema.safeParse(pre).success).toBe(true);
  });
});

describe("describeSchedule", () => {
  it("summarises each schedule type", () => {
    expect(describeSchedule({ type: "interval", everyMin: 30, withinWorkHours: true })).toBe(
      "كل 30 دقيقة وقت الشغل",
    );
    expect(describeSchedule({ type: "interval", everyMin: 120, withinWorkHours: false })).toBe(
      "كل ساعتين",
    );
    expect(describeSchedule({ type: "times", times: ["10:00"], days: [5] })).toBe(
      "كل جمعة الساعة 10:00 ص",
    );
    expect(
      describeSchedule({
        type: "anchor",
        anchors: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
        offsetMin: -10,
        days: [],
      }),
    ).toBe("قبل كل صلاة بـ 10 دقايق");
    expect(describeSchedule({ type: "anchor", anchors: ["Asr"], offsetMin: 0, days: [] })).toBe(
      "وقت العصر",
    );
  });

  it("uses Arabic counting forms", () => {
    expect(describeSchedule({ type: "interval", everyMin: 5, withinWorkHours: false })).toBe("كل 5 دقايق");
    expect(describeSchedule({ type: "interval", everyMin: 45, withinWorkHours: false })).toBe("كل 45 دقيقة");
    expect(describeSchedule({ type: "anchor", anchors: ["Fajr"], offsetMin: 2, days: [] })).toBe("بعد الفجر بـ دقيقتين");
    expect(describeSchedule({ type: "interval", everyMin: 180, withinWorkHours: false })).toBe("كل 3 ساعات");
  });

  it("formats 12h Arabic time", () => {
    expect(formatTime12Ar("00:05")).toBe("12:05 ص");
    expect(formatTime12Ar("13:30")).toBe("1:30 م");
  });
});

describe("routineNextFire", () => {
  const ctx = scheduleContextFromSettings({}, () => null);
  const routine = {
    enabled: true,
    schedule: { type: "times" as const, times: ["10:00"], days: [] },
    delivery: { bypassQuietHours: false },
  };

  it("returns null for disabled routines", () => {
    expect(routineNextFire({ ...routine, enabled: false }, ctx)).toBeNull();
  });

  it("accepts ISO strings from the wire", () => {
    const after = new Date("2026-01-05T09:00:00+02:00");
    const t = routineNextFire(
      { ...routine, snoozedUntil: "2026-01-05T09:05:00+02:00" },
      ctx,
      after,
    );
    expect(t).toEqual(new Date("2026-01-05T09:05:00+02:00"));
  });
});
