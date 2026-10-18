import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import * as api from "@/services/routines.service";
import type {
  CreateEventInput,
  CreateRoutineInput,
  RespondEventInput,
  UpdateRoutineInput,
} from "@/shared/routines/schema";
import type { DailyPrayerTimes } from "@/shared/schedule/types";
import type { RoutineDTO, TodayProgress } from "@/types/routines";

interface RoutinesState {
  items: RoutineDTO[];
  today: TodayProgress | null;
  /** Server-computed prayer times keyed by local date ("yyyy-MM-dd"). */
  prayerTimes: Record<string, DailyPrayerTimes>;
  timezone: string | null;
  status: "idle" | "loading" | "ready" | "error";
  lastFetchedAt: number | null;
}

const initialState: RoutinesState = {
  items: [],
  today: null,
  prayerTimes: {},
  timezone: null,
  status: "idle",
  lastFetchedAt: null,
};

export const fetchRoutines = createAsyncThunk("routines/fetch", api.getRoutines);

export const createRoutine = createAsyncThunk("routines/create", (input: CreateRoutineInput) =>
  api.createRoutine(input),
);

export const updateRoutine = createAsyncThunk(
  "routines/update",
  ({ id, changes }: { id: string; changes: UpdateRoutineInput }) => api.updateRoutine(id, changes),
);

export const deleteRoutine = createAsyncThunk("routines/delete", async (id: string) => {
  await api.deleteRoutine(id);
  return id;
});

export const logRoutineEvent = createAsyncThunk(
  "routines/logEvent",
  ({ id, input }: { id: string; input: CreateEventInput }) => api.logRoutineEvent(id, input),
);

export const respondToRoutineEvent = createAsyncThunk(
  "routines/respond",
  ({ id, eventId, input }: { id: string; eventId: string; input: RespondEventInput }) =>
    api.respondToRoutineEvent(id, eventId, input),
);

function upsert(state: RoutinesState, routine: RoutineDTO) {
  const index = state.items.findIndex((r) => r.id === routine.id);
  if (index === -1) state.items.push(routine);
  else state.items[index] = routine;
}

function bumpToday(state: RoutinesState, routineId: string, field: "fired" | "done") {
  if (!state.today) return;
  const progress = (state.today.byRoutine[routineId] ??= { fired: 0, done: 0 });
  progress[field] += 1;
}

const routinesSlice = createSlice({
  name: "routines",
  initialState,
  reducers: {
    upsertRoutine: (state, action: PayloadAction<RoutineDTO>) => upsert(state, action.payload),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRoutines.pending, (state) => {
        if (state.status === "idle") state.status = "loading";
      })
      .addCase(fetchRoutines.fulfilled, (state, { payload }) => {
        state.items = payload.routines;
        state.today = payload.today;
        state.prayerTimes = payload.prayerTimes;
        state.timezone = payload.timezone;
        state.status = "ready";
        state.lastFetchedAt = Date.now();
      })
      .addCase(fetchRoutines.rejected, (state) => {
        if (state.status !== "ready") state.status = "error";
      })
      .addCase(createRoutine.fulfilled, (state, { payload }) => upsert(state, payload))
      .addCase(updateRoutine.pending, (state, { meta }) => {
        // Optimistic toggle so switches feel instant; the response reconciles.
        const routine = state.items.find((r) => r.id === meta.arg.id);
        if (routine && meta.arg.changes.enabled !== undefined) {
          routine.enabled = meta.arg.changes.enabled;
        }
      })
      .addCase(updateRoutine.fulfilled, (state, { payload }) => upsert(state, payload))
      .addCase(updateRoutine.rejected, (state, { meta }) => {
        const routine = state.items.find((r) => r.id === meta.arg.id);
        if (routine && meta.arg.changes.enabled !== undefined) {
          routine.enabled = !meta.arg.changes.enabled;
        }
      })
      .addCase(deleteRoutine.fulfilled, (state, { payload }) => {
        state.items = state.items.filter((r) => r.id !== payload);
        if (state.today) delete state.today.byRoutine[payload];
      })
      .addCase(logRoutineEvent.fulfilled, (state, { payload, meta }) => {
        upsert(state, payload.routine);
        if (payload.deduped) return;
        if (meta.arg.input.scheduledFor) bumpToday(state, meta.arg.id, "fired");
        if (meta.arg.input.status === "done") bumpToday(state, meta.arg.id, "done");
      })
      .addCase(respondToRoutineEvent.fulfilled, (state, { payload, meta }) => {
        upsert(state, payload.routine);
        if (meta.arg.input.status === "done") bumpToday(state, meta.arg.id, "done");
      });
  },
});

export const { upsertRoutine } = routinesSlice.actions;
export default routinesSlice.reducer;
