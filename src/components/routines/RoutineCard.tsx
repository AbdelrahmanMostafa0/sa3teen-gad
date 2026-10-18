"use client";

import { useState } from "react";
import { useDispatch } from "react-redux";
import { Check, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { describeSchedule } from "@/shared/routines/describe";
import type { AppDispatch } from "@/store/store";
import { deleteRoutine, logRoutineEvent, updateRoutine } from "@/store/features/routinesSlice";
import type { RoutineDayProgress, RoutineDTO } from "@/types/routines";
import { formatFireTime, formatRelative } from "./routineMeta";

interface RoutineCardProps {
  routine: RoutineDTO;
  progress?: RoutineDayProgress;
  now: Date;
  onEdit: (routine: RoutineDTO) => void;
}

export default function RoutineCard({ routine, progress, now, onEdit }: RoutineCardProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [logging, setLogging] = useState(false);
  const done = progress?.done ?? 0;
  const next = routine.nextFireAt ? new Date(routine.nextFireAt) : null;
  const snoozed = routine.snoozedUntil && new Date(routine.snoozedUntil) > now;

  const logDone = async () => {
    setLogging(true);
    try {
      await dispatch(logRoutineEvent({ id: routine.id, input: { status: "done" } })).unwrap();
    } finally {
      setLogging(false);
    }
  };

  return (
    <article
      className={cn(
        "rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition-opacity",
        !routine.enabled && "opacity-60",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none select-none" aria-hidden>
          {routine.icon}
        </span>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-card-foreground truncate">{routine.title}</h3>
          <p className="text-sm text-muted-foreground">{describeSchedule(routine.schedule)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {!routine.enabled
              ? "متوقف"
              : next
                ? `${snoozed ? "مأجّل لـ" : "التذكير الجاي"} ${formatFireTime(next, now)} · ${formatRelative(next, now)}`
                : "مفيش تذكير قريب"}
          </p>
        </div>
        <Switch
          checked={routine.enabled}
          aria-label={routine.enabled ? "إيقاف" : "تشغيل"}
          onCheckedChange={(enabled) =>
            dispatch(updateRoutine({ id: routine.id, changes: { enabled } }))
          }
        />
      </div>

      {routine.dailyGoal ? (
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.min(100, (done / routine.dailyGoal) * 100)}%` }}
            />
          </div>
          <span className="text-sm tabular-nums text-muted-foreground">
            {done}/{routine.dailyGoal}
          </span>
        </div>
      ) : (
        done > 0 && <p className="mt-3 text-sm text-muted-foreground">خلصته {done} مرة النهاردة</p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" variant="secondary" onClick={logDone} disabled={logging}>
          <Check />
          {routine.dailyGoal ? "+1" : "عملته"}
        </Button>
        <div className="ms-auto flex items-center gap-1">
          {confirmingDelete ? (
            <>
              <span className="text-sm text-muted-foreground me-1">نمسحه؟</span>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => dispatch(deleteRoutine(routine.id))}
              >
                امسح
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmingDelete(false)}>
                لا
              </Button>
            </>
          ) : (
            <>
              <Button size="icon" variant="ghost" aria-label="تعديل" onClick={() => onEdit(routine)}>
                <Pencil />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="حذف"
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 />
              </Button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
