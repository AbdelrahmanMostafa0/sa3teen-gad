import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from "adhan";
import { TZDate } from "@date-fns/tz";
import { formatHHMM } from "../schedule/time";
import type { DailyPrayerTimes } from "../schedule/types";

export const CALCULATION_METHODS = [
  "MuslimWorldLeague",
  "Egyptian",
  "Karachi",
  "UmmAlQura",
  "Dubai",
  "MoonsightingCommittee",
  "NorthAmerica",
  "Kuwait",
  "Qatar",
  "Singapore",
  "Tehran",
  "Turkey",
] as const;
export type CalculationMethodName = (typeof CALCULATION_METHODS)[number];

// The authority most people in each country follow; everything else uses MWL.
const COUNTRY_METHOD: Record<string, CalculationMethodName> = {
  EGY: "Egyptian",
  SDN: "Egyptian",
  LBY: "Egyptian",
  SAU: "UmmAlQura",
  YEM: "UmmAlQura",
  ARE: "Dubai",
  OMN: "Dubai",
  BHR: "Dubai",
  KWT: "Kuwait",
  QAT: "Qatar",
  SGP: "Singapore",
  MYS: "Singapore",
  IDN: "Singapore",
  TUR: "Turkey",
  IRN: "Tehran",
  PAK: "Karachi",
  IND: "Karachi",
  BGD: "Karachi",
  AFG: "Karachi",
  USA: "NorthAmerica",
  CAN: "NorthAmerica",
  GBR: "MoonsightingCommittee",
};

export function methodForCountry(iso3: string): CalculationMethodName {
  return COUNTRY_METHOD[iso3.toUpperCase()] ?? "MuslimWorldLeague";
}

export interface PrayerLocation {
  latitude: number;
  longitude: number;
  method: CalculationMethodName;
  madhab?: "shafi" | "hanafi";
}

/** Prayer times as local "HH:mm" for a calendar date ("yyyy-MM-dd") in `tz`. */
export function computePrayerTimes(
  location: PrayerLocation,
  localDate: string,
  tz: string,
): DailyPrayerTimes {
  const [year, month, day] = localDate.split("-").map(Number);
  const params = CalculationMethod[location.method]();
  params.madhab = location.madhab === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;

  // adhan reads the calendar date from the Date's local fields, so build it
  // from local components; the result doesn't depend on the server's zone.
  const times = new PrayerTimes(
    new Coordinates(location.latitude, location.longitude),
    new Date(year, month - 1, day),
    params,
  );

  const toLocal = (instant: Date) => {
    const z = new TZDate(instant.getTime(), tz);
    return formatHHMM(z.getHours() * 60 + z.getMinutes());
  };

  return {
    Fajr: toLocal(times.fajr),
    Dhuhr: toLocal(times.dhuhr),
    Asr: toLocal(times.asr),
    Maghrib: toLocal(times.maghrib),
    Isha: toLocal(times.isha),
  };
}

/** A memoised `ScheduleContext.prayerTimes` provider; null when location is unknown. */
export function createPrayerTimesProvider(
  location: PrayerLocation | null,
  tz: string,
): (localDate: string) => DailyPrayerTimes | null {
  if (!location) return () => null;
  const cache = new Map<string, DailyPrayerTimes>();
  return (localDate) => {
    let times = cache.get(localDate);
    if (!times) {
      times = computePrayerTimes(location, localDate, tz);
      cache.set(localDate, times);
    }
    return times;
  };
}
