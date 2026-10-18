"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/store/store";
import {
  fetchRoutines,
  logRoutineEvent,
  respondToRoutineEvent,
} from "@/store/features/routinesSlice";
import { useScheduleContext } from "@/hooks/useScheduleContext";
import { routineNextFire } from "@/shared/routines/next";
import type { RoutineDTO } from "@/types/routines";
import ReminderStack, { SNOOZE_MINUTES, type ActiveReminder } from "./ReminderStack";
import { routineSubtitle, soundFor } from "./routineMeta";

const TICK_MS = 15_000;
/** Reminders this late (laptop asleep, tab closed) are logged as missed, not shown. */
const MISSED_AFTER_MS = 15 * 60_000;
/** A reminder held back for a focus session is dropped after this long. */
const MAX_DEFER_MS = 3 * 60 * 60_000;
const AUTO_HIDE_MS = 2 * 60_000;
const REFRESH_WHEN_STALE_MS = 30 * 60_000;
const PRESENCE_INTERVAL_MS = 30_000;

function playSound(src: string) {
  const audio = new Audio(src);
  // Browsers block audio until the user has interacted with the page.
  audio.play().catch(() => {});
}

function systemNotification(routine: RoutineDTO) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return; // the in-page card is enough
  const n = new Notification(`${routine.icon} ${routine.title}`, {
    body: routineSubtitle(routine),
    tag: routine.id,
  });
  n.onclick = () => {
    window.focus();
    n.close();
  };
}

/**
 * Delivers routine reminders while the app is open. The server owns the
 * schedule (each routine carries `nextFireAt`); this component fires due
 * reminders, records them, and holds back "defer during focus" ones until the
 * current Pomodoro focus session ends.
 */
export default function RoutineScheduler() {
  const dispatch = useDispatch<AppDispatch>();
  const { items, today, lastFetchedAt } = useSelector((state: RootState) => state.Routines);
  const running = useSelector((state: RootState) => state.Timer.running);
  const ctx = useScheduleContext();

  const [reminders, setReminders] = useState<ActiveReminder[]>([]);
  const fired = useRef(new Set<string>());
  const deferred = useRef(new Set<string>());
  // For the client-side fallback (anchor routines the server couldn't resolve)
  const lastFiredFor = useRef(new Map<string, number>());

  useEffect(() => {
    dispatch(fetchRoutines());
  }, [dispatch]);

  // Refetch when coming back to a stale tab (new day, settings changed elsewhere).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!lastFetchedAt || Date.now() - lastFetchedAt > REFRESH_WHEN_STALE_MS) {
        dispatch(fetchRoutines());
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [dispatch, lastFetchedAt]);

  // Heartbeat so the push worker knows a tab is open (and whether a focus
  // session is running) and leaves delivery to this tab.
  useEffect(() => {
    const focusEndsAt = running?.type === "focus" ? running.endsAt : null;
    const beat = () => axios.post("/api/presence", { focusEndsAt }).catch(() => {});
    beat();
    const id = setInterval(beat, PRESENCE_INTERVAL_MS);
    const leave = () =>
      navigator.sendBeacon?.(
        "/api/presence",
        new Blob([JSON.stringify({ leaving: true })], { type: "application/json" }),
      );
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", leave);
    };
  }, [running]);

  const dueAt = useCallback(
    (routine: RoutineDTO): number | null => {
      if (!routine.enabled) return null;
      if (routine.nextFireAt) return Date.parse(routine.nextFireAt);
      if (routine.schedule.type !== "anchor") return null;
      // The server had no prayer times (couldn't geocode); compute locally.
      const after = lastFiredFor.current.get(routine.id) ?? lastFetchedAt ?? Date.now();
      return routineNextFire(routine, ctx, new Date(after))?.getTime() ?? null;
    },
    [ctx, lastFetchedAt],
  );

  const present = useCallback(
    (routine: RoutineDTO, eventId: string | null, doneToday: number) => {
      const key = `${routine.id}|${eventId ?? Date.now()}`;
      setReminders((current) => [
        ...current.filter((r) => r.routine.id !== routine.id),
        { key, routine, eventId, doneToday },
      ]);
      if (routine.delivery.sound) playSound(soundFor(routine.kind));
      if (routine.delivery.notification) systemNotification(routine);
      setTimeout(
        () => setReminders((current) => current.filter((r) => r.key !== key)),
        AUTO_HIDE_MS,
      );
    },
    [],
  );

  const fire = useCallback(
    async (routine: RoutineDTO, scheduledFor: number, status: "pending" | "missed") => {
      const key = `${routine.id}|${scheduledFor}`;
      if (fired.current.has(key)) return;
      fired.current.add(key);
      lastFiredFor.current.set(routine.id, scheduledFor);
      const doneToday = today?.byRoutine[routine.id]?.done ?? 0;

      try {
        const res = await dispatch(
          logRoutineEvent({
            id: routine.id,
            input: { status, scheduledFor: new Date(scheduledFor).toISOString() },
          }),
        ).unwrap();
        // Another tab already delivered this one.
        if (status === "pending" && !res.deduped) present(res.routine, res.event?.id ?? null, doneToday);
      } catch {
        // Offline: still remind; there's just no event to respond to.
        if (status === "pending") present(routine, null, doneToday);
      }
    },
    [dispatch, present, today],
  );

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      const focusing = running?.type === "focus" && running.endsAt > now;

      for (const routine of items) {
        const at = dueAt(routine);
        if (at === null || at > now) continue;
        const late = now - at;
        const canDefer = routine.delivery.deferDuringFocus && late < MAX_DEFER_MS;

        if (canDefer && focusing) {
          deferred.current.add(routine.id);
          continue;
        }

        const wasDeferred = deferred.current.delete(routine.id);
        fire(routine, at, late > MISSED_AFTER_MS && !(wasDeferred && canDefer) ? "missed" : "pending");
      }
    };

    check(); // also runs right when a focus session ends
    const id = setInterval(check, TICK_MS);
    return () => clearInterval(id);
  }, [items, running, dueAt, fire]);

  const respond = useCallback(
    (reminder: ActiveReminder, action: "done" | "snoozed" | "skipped") => {
      setReminders((current) => current.filter((r) => r.key !== reminder.key));
      const { routine, eventId } = reminder;
      if (eventId) {
        dispatch(
          respondToRoutineEvent({
            id: routine.id,
            eventId,
            input:
              action === "snoozed"
                ? { status: action, snoozeMinutes: SNOOZE_MINUTES }
                : { status: action },
          }),
        );
      } else if (action === "done") {
        dispatch(logRoutineEvent({ id: routine.id, input: { status: "done" } }));
      }
    },
    [dispatch],
  );

  const dismiss = useCallback((reminder: ActiveReminder) => {
    setReminders((current) => current.filter((r) => r.key !== reminder.key));
  }, []);

  return <ReminderStack reminders={reminders} onRespond={respond} onDismiss={dismiss} />;
}
