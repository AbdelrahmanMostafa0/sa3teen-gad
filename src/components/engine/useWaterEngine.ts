import { useEffect } from "react";
import { useSelector } from "react-redux";
import { notify } from "@/lib/notify";
import { playSound } from "@/lib/sound";
import { readStored, writeStored } from "@/lib/storage";
import { onTick } from "@/lib/ticker";
import { showToast } from "@/lib/toast";
import { RootState } from "@/store/store";

const KEY = "sa3teen-water";
/** Overdue by more than this means the app was closed: just start again. */
const STALE_MS = 2 * 60_000;

export const useWaterEngine = () => {
  const loaded = useSelector((state: RootState) => state.Settings.loaded);
  const { enabled, interval } = useSelector(
    (state: RootState) => state.Settings.waterReminder,
  );

  useEffect(() => {
    if (!loaded || !enabled || !interval) return;
    const every = interval * 60_000;

    return onTick(() => {
      const now = Date.now();
      // Stored, so reloading doesn't restart the wait and tabs share it.
      const next = readStored<{ at: number; interval: number }>(KEY);
      if (next && next.interval === interval && now < next.at) return;

      writeStored(KEY, { at: now + every, interval });
      const due =
        next && next.interval === interval && now - next.at < STALE_MS;
      if (!due) return;

      const message = "اشرب شوية مية";
      const detail = "بفكرك عشان صحتك يا جميل";
      playSound("water-drip");
      showToast(message, { detail, tone: "water", duration: 10_000 });
      void notify(message, { body: detail, tag: "water" });
    });
  }, [loaded, enabled, interval]);
};
