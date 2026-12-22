import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { notify } from "@/lib/notify";
import { dateIn, minuteOfDayIn, PRAYER_LABELS, toMinutes } from "@/lib/prayer";
import { playSound } from "@/lib/sound";
import { claimOnce } from "@/lib/storage";
import { onTick } from "@/lib/ticker";
import { showToast } from "@/lib/toast";
import { loadPrayers, prayerKey } from "@/store/features/prayerSlice";
import store, { AppDispatch, RootState } from "@/store/store";

const RETRY_MS = 60_000;
/** Still worth saying if the device was asleep for a moment. */
const GRACE_MINUTES = 2;

const remind = (message: string, detail: string, tag: string) => {
  playSound("prayer-reminder");
  showToast(message, { detail, tone: "prayer", duration: 15_000 });
  void notify(message, { body: detail, tag, icon: "/prayer-icon.png" });
};

const checkReminders = (now: number) => {
  const { Settings, Prayers } = store.getState();
  const { prayerReminder } = Settings;
  if (!Settings.loaded || !prayerReminder.enabled) return;

  const today = dateIn(now, Prayers.timezone);
  if (!Prayers.key.startsWith(today)) return;
  const minute = minuteOfDayIn(now, Prayers.timezone);

  for (const { name, time } of Prayers.times) {
    if (name === "Sunrise") continue;
    const own = prayerReminder.perPrayer[name];
    const label = PRAYER_LABELS[name];
    const at = toMinutes(time);
    const isDue = (target: number) =>
      minute >= target && minute < target + GRACE_MINUTES;

    if (prayerReminder.atTimeReminderEnabled && own?.atTime && isDue(at)) {
      const id = `${today}-${name}-at`;
      if (claimOnce(id)) remind(`حان وقت صلاة ${label}`, "حي على الصلاة", id);
    }

    const early = prayerReminder.preReminderMinutes;
    if (
      prayerReminder.preReminderEnabled &&
      own?.pre &&
      isDue(at - early) &&
      minute < at
    ) {
      const id = `${today}-${name}-pre`;
      if (claimOnce(id)) {
        const left = at - minute;
        remind(`صلاة ${label} قرّبت`, `فاضل ${left} دقيقة`, id);
      }
    }
  }
};

export const usePrayerEngine = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { city, country } = useSelector(
    (state: RootState) => state.Settings.location,
  );
  const loaded = useSelector((state: RootState) => state.Settings.loaded);

  useEffect(() => {
    if (!loaded || !city || !country) return;
    let lastTry = 0;

    const tick = () => {
      const now = Date.now();
      const { Prayers } = store.getState();
      // The timezone we know belongs to the loaded place, not to a new one.
      const samePlace = Prayers.key.endsWith(`|${country}|${city}`);
      const date = dateIn(now, samePlace ? Prayers.timezone : undefined);
      const request = { city, country, date };

      if (
        Prayers.key !== prayerKey(request) &&
        Prayers.status !== "loading" &&
        now - lastTry > (Prayers.status === "failed" ? RETRY_MS : 1000)
      ) {
        lastTry = now;
        dispatch(loadPrayers(request));
      }
      if (samePlace) checkReminders(now);
    };
    tick();
    return onTick(tick);
  }, [loaded, city, country, dispatch]);
};
