"use client";

import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store/store";
import { scheduleContextFromSettings } from "@/shared/routines/next";
import { localDateKey, type DailyPrayerTimes, type ScheduleContext } from "@/shared/schedule";

/**
 * The scheduling context for client-side previews and reminders. Prayer times
 * come from the server (same calculation as the API and worker); when the
 * server couldn't geocode the user's city, today's Aladhan times shown in the
 * prayer bar are used instead.
 */
export function useScheduleContext(): ScheduleContext {
  const settings = useSelector((state: RootState) => state.Settings);
  const serverTimezone = useSelector((state: RootState) => state.Routines.timezone);
  const serverPrayers = useSelector((state: RootState) => state.Routines.prayerTimes);
  const displayedPrayers = useSelector((state: RootState) => state.Prayers.prayerTimes);

  return useMemo(() => {
    const timezone =
      settings.timezone ?? serverTimezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

    const fallback: DailyPrayerTimes = {};
    for (const p of displayedPrayers) {
      if (p.name !== "Sunrise" && p.time24) fallback[p.name] = p.time24.slice(0, 5);
    }
    const todayKey = localDateKey(timezone, new Date());
    const hasFallback = Object.keys(fallback).length > 0;

    return scheduleContextFromSettings(
      { timezone, workSchedule: settings.workSchedule, quietHours: settings.quietHours },
      (key) => serverPrayers[key] ?? (key === todayKey && hasFallback ? fallback : null),
    );
  }, [
    settings.timezone,
    settings.workSchedule,
    settings.quietHours,
    serverTimezone,
    serverPrayers,
    displayedPrayers,
  ]);
}
