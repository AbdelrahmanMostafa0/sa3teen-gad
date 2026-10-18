"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RoutineDTO } from "@/types/routines";
import { routineSubtitle } from "./routineMeta";

export interface ActiveReminder {
  key: string;
  routine: RoutineDTO;
  /** Null when the event couldn't be recorded (offline). */
  eventId: string | null;
  doneToday: number;
}

interface ReminderStackProps {
  reminders: ActiveReminder[];
  onRespond: (reminder: ActiveReminder, action: "done" | "snoozed" | "skipped") => void;
  onDismiss: (reminder: ActiveReminder) => void;
}

export const SNOOZE_MINUTES = 10;

export default function ReminderStack({ reminders, onRespond, onDismiss }: ReminderStackProps) {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 inset-x-3 sm:inset-x-auto sm:end-5 z-[60] flex flex-col gap-3 sm:w-[380px] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {reminders.slice(-3).map((reminder) => {
          const { routine } = reminder;
          return (
            <motion.div
              key={reminder.key}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.15 } }}
              role="alertdialog"
              aria-label={routine.title}
              className="pointer-events-auto rounded-2xl border border-border/60 bg-card/95 backdrop-blur-md shadow-xl p-4"
            >
              <div className="flex items-start gap-3">
                <span className="text-3xl leading-none select-none" aria-hidden>
                  {routine.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-card-foreground">{routine.title}</p>
                  <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">
                    {routineSubtitle(routine)}
                  </p>
                  {routine.dailyGoal && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{
                            width: `${Math.min(100, (reminder.doneToday / routine.dailyGoal) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {reminder.doneToday}/{routine.dailyGoal}
                      </span>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => onDismiss(reminder)}
                  className="text-muted-foreground hover:text-foreground transition-colors -mt-1 -me-1 p-1 rounded-md"
                  aria-label="إخفاء"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <Button size="sm" className="flex-1" onClick={() => onRespond(reminder, "done")}>
                  <Check />
                  تمام
                </Button>
                <Button size="sm" variant="outline" onClick={() => onRespond(reminder, "snoozed")}>
                  <Clock />
                  بعد {SNOOZE_MINUTES} دقايق
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onRespond(reminder, "skipped")}>
                  تخطي
                </Button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
