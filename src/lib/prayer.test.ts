import { expect, it } from "vitest";
import { dateIn, formatTime12, minuteOfDayIn, nextPrayer, PrayerTime, toApiCountry } from "./prayer";

const times: PrayerTime[] = [
  { name: "Fajr", time: "05:14" },
  { name: "Sunrise", time: "06:47" },
  { name: "Dhuhr", time: "11:54" },
  { name: "Asr", time: "14:41" },
  { name: "Maghrib", time: "17:00" },
  { name: "Isha", time: "18:23" },
];

it("finds the next prayer and skips sunrise", () => {
  expect(nextPrayer(times, 6 * 60)).toEqual({ name: "Dhuhr", minutes: 354 });
  expect(nextPrayer(times, 0)).toEqual({ name: "Fajr", minutes: 314 });
});
it("wraps to tomorrow's Fajr after Isha", () => {
  expect(nextPrayer(times, 23 * 60)).toEqual({ name: "Fajr", minutes: 374 });
});
it("moves on once a prayer's minute arrives", () => {
  expect(nextPrayer(times, 17 * 60)?.name).toBe("Isha");
});
it("handles missing times", () => expect(nextPrayer([], 0)).toBeNull());
it("reads the clock in the location's timezone", () => {
  const now = Date.UTC(2026, 11, 22, 23, 30);
  expect(dateIn(now, "Africa/Cairo")).toBe("23-12-2026");
  expect(minuteOfDayIn(now, "Africa/Cairo")).toBe(90);
  expect(dateIn(now, "UTC")).toBe("22-12-2026");
});
it("converts country codes but leaves names alone", () => {
  expect(toApiCountry("GBR")).toBe("GB");
  expect(toApiCountry("Egypt")).toBe("Egypt");
});
it("formats in Arabic 12-hour time", () => {
  expect(formatTime12("00:05")).toBe("12:05 ص");
  expect(formatTime12("12:00")).toBe("12:00 م");
  expect(formatTime12("17:00")).toBe("5:00 م");
});
