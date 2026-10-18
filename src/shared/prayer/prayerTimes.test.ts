import { describe, expect, it } from "vitest";
import { parseHHMM } from "../schedule/time";
import { PRAYER_NAMES } from "../schedule/types";
import {
  computePrayerTimes,
  createPrayerTimesProvider,
  methodForCountry,
  type PrayerLocation,
} from "./prayerTimes";

const CAIRO: PrayerLocation = { latitude: 30.0444, longitude: 31.2357, method: "Egyptian" };

describe("computePrayerTimes", () => {
  it("matches the Egyptian authority's published times for Cairo", () => {
    // Cross-checked against api.aladhan.com (method 5) for 2026-01-05.
    // adhan doesn't apply Aladhan's +1 min Dhuhr/Asr adjustments, so allow 1 min.
    const times = computePrayerTimes(CAIRO, "2026-01-05", "Africa/Cairo");
    const expected = { Fajr: "05:20", Dhuhr: "12:00", Asr: "14:50", Maghrib: "17:09", Isha: "18:32" };
    for (const name of PRAYER_NAMES) {
      const diff = Math.abs(parseHHMM(times[name]!) - parseHHMM(expected[name]));
      expect(diff, name).toBeLessThanOrEqual(1);
    }
  });

  it("returns prayers in order", () => {
    const times = computePrayerTimes(CAIRO, "2026-07-01", "Africa/Cairo");
    const minutes = PRAYER_NAMES.map((n) => parseHHMM(times[n]!));
    expect([...minutes].sort((a, b) => a - b)).toEqual(minutes);
  });

  it("reflects Egypt's summer time (UTC+3)", () => {
    // Solar noon in Cairo is ~11:55 UTC+2, so Dhuhr lands just before 13:00 in summer.
    const { Dhuhr } = computePrayerTimes(CAIRO, "2026-07-01", "Africa/Cairo");
    expect(parseHHMM(Dhuhr!)).toBeGreaterThanOrEqual(parseHHMM("12:50"));
    expect(parseHHMM(Dhuhr!)).toBeLessThanOrEqual(parseHHMM("13:05"));
  });

  it("puts Hanafi Asr later than Shafi", () => {
    const shafi = computePrayerTimes(CAIRO, "2026-01-05", "Africa/Cairo");
    const hanafi = computePrayerTimes({ ...CAIRO, madhab: "hanafi" }, "2026-01-05", "Africa/Cairo");
    expect(parseHHMM(hanafi.Asr!)).toBeGreaterThan(parseHHMM(shafi.Asr!));
  });
});

describe("createPrayerTimesProvider", () => {
  it("returns null without a location", () => {
    expect(createPrayerTimesProvider(null, "Africa/Cairo")("2026-01-05")).toBeNull();
  });

  it("memoises per date", () => {
    const provider = createPrayerTimesProvider(CAIRO, "Africa/Cairo");
    expect(provider("2026-01-05")).toBe(provider("2026-01-05"));
  });
});

describe("methodForCountry", () => {
  it("maps known countries and falls back to MWL", () => {
    expect(methodForCountry("EGY")).toBe("Egyptian");
    expect(methodForCountry("sau")).toBe("UmmAlQura");
    expect(methodForCountry("FRA")).toBe("MuslimWorldLeague");
  });
});
