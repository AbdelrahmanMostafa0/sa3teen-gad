import countryCodes from "@/data/country-codes.json";
import { PrayerName } from "@/types/user";

export type PrayerSlot = PrayerName | "Sunrise";
export interface PrayerTime {
  name: PrayerSlot;
  /** HH:mm, 24-hour, in the location's own timezone. */
  time: string;
}

export const PRAYER_SLOTS: PrayerSlot[] = [
  "Fajr",
  "Sunrise",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
];

export const PRAYER_LABELS: Record<PrayerSlot, string> = {
  Fajr: "الفجر",
  Sunrise: "الشروق",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

/** Settings store ISO3 codes, but the prayer API only resolves ISO2 reliably. */
export const toApiCountry = (country: string) =>
  (countryCodes as Record<string, string>)[country] ?? country;

const parts = (now: number, timeZone?: string) => {
  const format = (zone?: string) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hourCycle: "h23",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);
  let list;
  try {
    list = format(timeZone);
  } catch {
    list = format();
  }
  return Object.fromEntries(list.map(({ type, value }) => [type, value]));
};

/** DD-MM-YYYY, the only order the prayer API reads correctly. */
export const dateIn = (now: number, timeZone?: string) => {
  const { day, month, year } = parts(now, timeZone);
  return `${day}-${month}-${year}`;
};

export const minuteOfDayIn = (now: number, timeZone?: string) => {
  const { hour, minute } = parts(now, timeZone);
  return Number(hour) * 60 + Number(minute);
};

export const toMinutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

/** The next prayer and minutes until it. After Isha that is tomorrow's Fajr. */
export const nextPrayer = (times: PrayerTime[], minuteOfDay: number) => {
  const prayers = times.filter(({ name }) => name !== "Sunrise");
  if (prayers.length === 0) return null;
  const upcoming = prayers.find(({ time }) => toMinutes(time) > minuteOfDay);
  const { name, time } = upcoming ?? prayers[0];
  const wait = toMinutes(time) - minuteOfDay;
  return { name, minutes: upcoming ? wait : wait + 24 * 60 };
};

export const formatTime12 = (time: string) => {
  const [hour, minute] = time.split(":");
  const suffix = Number(hour) >= 12 ? "م" : "ص";
  return `${Number(hour) % 12 || 12}:${minute} ${suffix}`;
};
