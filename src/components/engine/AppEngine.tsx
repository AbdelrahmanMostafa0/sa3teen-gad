"use client";

import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { readStored, TIMER_KEY, writeStored } from "@/lib/storage";
import { prayersRestored } from "@/store/features/prayerSlice";
import type { PrayerData } from "@/store/features/prayerSlice";
import { getSettings, settingsChanged } from "@/store/features/settingsSlice";
import { restored, StoredTimer } from "@/store/features/timerSlice";
import { fetchUser } from "@/store/features/userSlice";
import store, { AppDispatch } from "@/store/store";
import { SettingsUpdateInput } from "@/types/user";
import { usePrayerEngine } from "./usePrayerEngine";
import { useTimerEngine } from "./useTimerEngine";
import { useWaterEngine } from "./useWaterEngine";

const SETTINGS_KEY = "sa3teen-settings";
const PRAYERS_KEY = "sa3teen-prayers";

const without = <T extends object, K extends keyof T>(source: T, key: K) => {
  const copy: Partial<T> = { ...source };
  delete copy[key];
  return copy as Omit<T, K>;
};

/**
 * Restores what this device remembers, then keeps it saved. Saving happens in
 * the same tick as the change, which is what lets tabs trust each other.
 */
const restoreAndPersist = (dispatch: AppDispatch) => {
  const timer = readStored<StoredTimer>(TIMER_KEY);
  if (timer) dispatch(restored(timer));
  const settings = readStored<SettingsUpdateInput>(SETTINGS_KEY);
  if (settings) dispatch(settingsChanged(settings));
  const prayers = readStored<PrayerData>(PRAYERS_KEY);
  if (prayers) dispatch(prayersRestored(prayers));

  let previous = store.getState();
  return store.subscribe(() => {
    const state = store.getState();
    if (state.Timer !== previous.Timer) {
      writeStored(TIMER_KEY, without(state.Timer, "stats"));
    }
    if (state.Settings !== previous.Settings && state.Settings.loaded) {
      writeStored(SETTINGS_KEY, without(state.Settings, "loaded"));
    }
    if (state.Prayers !== previous.Prayers && state.Prayers.key) {
      const { key, times, timezone } = state.Prayers;
      writeStored(PRAYERS_KEY, { key, times, timezone });
    }
    previous = state;
  });
};

/** Everything that must keep working on every page. Mounted once, in the root layout. */
export default function AppEngine() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    const stopPersisting = restoreAndPersist(dispatch);
    dispatch(fetchUser());
    dispatch(getSettings());

    // Another tab started, paused or finished the timer.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TIMER_KEY) return;
      const timer = readStored<StoredTimer>(TIMER_KEY);
      if (timer) dispatch(restored(timer));
    };
    window.addEventListener("storage", onStorage);
    return () => {
      stopPersisting();
      window.removeEventListener("storage", onStorage);
    };
  }, [dispatch]);

  useTimerEngine();
  usePrayerEngine();
  useWaterEngine();
  return null;
}
