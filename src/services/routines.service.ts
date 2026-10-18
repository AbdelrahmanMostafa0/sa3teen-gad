import axios from "axios";
import type {
  CreateEventInput,
  CreateRoutineInput,
  RespondEventInput,
  UpdateRoutineInput,
} from "@/shared/routines/schema";
import type { DailyPrayerTimes } from "@/shared/schedule/types";
import type { RoutineDTO, RoutineEventDTO, TodayProgress } from "@/types/routines";

export interface RoutinesListResponse {
  timezone: string;
  routines: RoutineDTO[];
  today: TodayProgress;
  prayerTimes: Record<string, DailyPrayerTimes>;
}

export interface RoutineEventResponse {
  deduped: boolean;
  event: RoutineEventDTO | null;
  routine: RoutineDTO;
}

const browserTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

export async function getRoutines(): Promise<RoutinesListResponse> {
  const tz = browserTimezone();
  const res = await axios.get("/api/routines", {
    headers: tz ? { "x-timezone": tz } : undefined,
  });
  return res.data;
}

export async function createRoutine(input: CreateRoutineInput): Promise<RoutineDTO> {
  const res = await axios.post("/api/routines", input);
  return res.data.routine;
}

export async function updateRoutine(id: string, changes: UpdateRoutineInput): Promise<RoutineDTO> {
  const res = await axios.patch(`/api/routines/${id}`, changes);
  return res.data.routine;
}

export async function deleteRoutine(id: string): Promise<void> {
  await axios.delete(`/api/routines/${id}`);
}

export async function logRoutineEvent(
  id: string,
  input: CreateEventInput,
): Promise<RoutineEventResponse> {
  const res = await axios.post(`/api/routines/${id}/events`, input);
  return res.data;
}

export async function respondToRoutineEvent(
  id: string,
  eventId: string,
  input: RespondEventInput,
): Promise<{ event: RoutineEventDTO; routine: RoutineDTO }> {
  const res = await axios.patch(`/api/routines/${id}/events/${eventId}`, input);
  return res.data;
}
