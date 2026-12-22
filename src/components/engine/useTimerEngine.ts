import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { notify } from "@/lib/notify";
import { playSound } from "@/lib/sound";
import { readStored, TIMER_KEY } from "@/lib/storage";
import { onTick } from "@/lib/ticker";
import { formatClock, isExpired, timeLeft } from "@/lib/timer";
import { showToast } from "@/lib/toast";
import { pingPomodoroSession } from "@/services/pomodoro.service";
import {
  finishRun,
  loadStats,
  restored,
  StoredTimer,
  toggleRun,
} from "@/store/features/timerSlice";
import store, { AppDispatch, RootState } from "@/store/store";

/** Past this, the app was closed when time ran out: say so, skip the alarm. */
const LATE_MS = 90_000;
const PING_MS = 60_000;
const COUNTDOWN_TITLE = /^\d+:\d\d · /;

const announce = (finished: StoredTimer, late: boolean) => {
  const wasFocus = finished.mode === "focus";
  const { mode } = store.getState().Timer;
  const message = wasFocus ? "عاش! جلسة التركيز خلصت" : "البريك خلص";
  const detail = !wasFocus
    ? "يلا نرجع نركز"
    : mode === "longBreak"
      ? "أربع جلسات ورا بعض! تستاهل بريك طويل"
      : "خد بريك قصير وارجع";

  if (late) {
    showToast(`${message} وانت مش هنا`, { detail, tone: "timer", duration: 8000 });
    return;
  }
  // "شطبنا" when the work is over, "الشغل شغل" when it is time to go back to it.
  playSound(wasFocus ? "4tbna" : "elsho8l-sho8l");
  showToast(message, { detail, tone: "timer", duration: 8000 });
  void notify(message, { body: detail, tag: `timer-${finished.runId}` });
};

/** With several tabs open, exactly one of them ends the session. */
const finishOnce = async (dispatch: AppDispatch) => {
  const run = () => {
    const mine = store.getState().Timer;
    const shared = readStored<StoredTimer>(TIMER_KEY);
    if (shared && shared.runId !== mine.runId) {
      dispatch(restored(shared));
      return;
    }
    const now = Date.now();
    if (!isExpired(mine, now)) return;
    const late = now - (mine.endsAt ?? now) > LATE_MS;
    dispatch(finishRun());
    announce(mine, late);
  };
  if (navigator.locks) await navigator.locks.request("sa3teen-finish", run);
  else run();
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  !!target.closest(
    "input, textarea, select, button, a, [contenteditable], [role=dialog], [role=menu], [role=listbox], [role=button]",
  );

export const useTimerEngine = () => {
  const dispatch = useDispatch<AppDispatch>();
  const status = useSelector((state: RootState) => state.Timer.status);
  const sessionId = useSelector((state: RootState) => state.Timer.sessionId);
  const signedIn = useSelector((state: RootState) => state.User.isAuthenticated);

  useEffect(() => {
    if (status === "idle") return;
    let pageTitle = document.title.replace(COUNTDOWN_TITLE, "");
    let finishing = false;

    const tick = () => {
      const { Timer } = store.getState();
      const now = Date.now();
      if (isExpired(Timer, now) && !finishing) {
        finishing = true;
        void finishOnce(dispatch).finally(() => (finishing = false));
        return;
      }
      // Navigating replaces the title, so pick up the new page's name.
      if (!COUNTDOWN_TITLE.test(document.title)) pageTitle = document.title;
      document.title = `${formatClock(timeLeft(Timer, now))} · ${pageTitle}`;
    };
    tick();
    const stop = onTick(tick);
    return () => {
      stop();
      if (COUNTDOWN_TITLE.test(document.title)) document.title = pageTitle;
    };
  }, [status, dispatch]);

  useEffect(() => {
    if (status !== "running" || !sessionId) return;
    const interval = setInterval(() => {
      pingPomodoroSession(sessionId).catch(() => {});
    }, PING_MS);
    return () => clearInterval(interval);
  }, [status, sessionId]);

  useEffect(() => {
    if (signedIn) dispatch(loadStats());
  }, [signedIn, dispatch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (window.location.pathname !== "/" || isTyping(event.target)) return;
      if (document.querySelector("[role=dialog]")) return;
      event.preventDefault();
      dispatch(toggleRun());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);
};
