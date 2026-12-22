import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { showToast } from "@/lib/toast";
import { updateSettings } from "@/services/profile";
import { getSettings, settingsChanged } from "@/store/features/settingsSlice";
import store, { AppDispatch, RootState } from "@/store/store";
import { SettingsUpdateInput } from "@/types/user";
import { mergeDeep } from "@/utils/mergeDeep";

const SAVE_DELAY = 600;

// Shared by every component, so quick changes become one request and leaving
// the page doesn't cancel it.
let pending: SettingsUpdateInput | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const flush = async () => {
  clearTimeout(timer);
  if (!pending) return;
  const changes = pending;
  pending = null;
  try {
    await updateSettings(changes);
    if (!pending) showToast("اتحفظ", { duration: 1800 });
  } catch {
    showToast("الإعدادات ما اتحفظتش. جرّب تاني", { tone: "error" });
    // Go back to what is really stored.
    if (!pending) store.dispatch(getSettings());
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (!pending) return;
    // Unlike a normal request, this one survives the page closing.
    void fetch("/api/user/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pending),
      keepalive: true,
    });
    pending = null;
  });
}

const useSettings = () => {
  const dispatch = useDispatch<AppDispatch>();
  const settings = useSelector((state: RootState) => state.Settings);

  const save = useCallback(
    (changes: SettingsUpdateInput) => {
      dispatch(settingsChanged(changes));
      pending = pending ? mergeDeep(pending, changes) : changes;
      clearTimeout(timer);
      timer = setTimeout(flush, SAVE_DELAY);
    },
    [dispatch],
  );

  return { settings, save };
};

export default useSettings;
