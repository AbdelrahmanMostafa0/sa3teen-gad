import type { RoutineDelivery, RoutineEventStatus, RoutineKind } from "@/shared/routines/schema";
import type { RoutineSchedule } from "@/shared/schedule/types";

/** A routine as returned by the API (dates are ISO strings). */
export interface RoutineDTO {
  id: string;
  title: string;
  icon: string;
  kind: RoutineKind;
  schedule: RoutineSchedule;
  delivery: RoutineDelivery;
  dailyGoal: number | null;
  enabled: boolean;
  presetKey: string | null;
  lastTriggeredAt: string | null;
  snoozedUntil: string | null;
  nextFireAt: string | null;
  createdAt: string;
}

export interface RoutineEventDTO {
  id: string;
  routineId: string;
  status: RoutineEventStatus;
  scheduledFor: string | null;
  firedAt: string;
  respondedAt: string | null;
  localDate: string;
}

export interface RoutineDayProgress {
  /** Reminders delivered by the scheduler. */
  fired: number;
  /** Marked done, from a reminder or logged manually. */
  done: number;
}

export interface TodayProgress {
  date: string;
  byRoutine: Record<string, RoutineDayProgress>;
}
