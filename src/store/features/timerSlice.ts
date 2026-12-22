import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  finishTimer,
  initialTimer,
  pauseTimer,
  resetTimer,
  resumeTimer,
  startTimer,
  switchMode,
  TimerCore,
  TimerMode,
} from "@/lib/timer";
import {
  completePomodoroSession,
  createPomodoroSession,
  getPomodoroStats,
  pausePomodoroSession,
  resumePomodoroSession,
  terminatePomodoroSession,
} from "@/services/pomodoro.service";
import type { AppDispatch, RootState } from "@/store/store";

type ModeStats = { count: number; timeSpent: number };

export interface TimerState extends TimerCore {
  /** Server record for the current run. Null for guests or while offline. */
  sessionId: string | null;
  focusTask: { id: string; title: string } | null;
  stats: Record<TimerMode, ModeStats> | null;
}

export type StoredTimer = Omit<TimerState, "stats">;

const initialState: TimerState = {
  ...initialTimer,
  sessionId: null,
  focusTask: null,
  stats: null,
};

const timerSlice = createSlice({
  name: "timer",
  initialState,
  reducers: {
    restored: (state, action: PayloadAction<Partial<StoredTimer>>) => ({
      ...state,
      ...action.payload,
    }),
    started: (
      state,
      action: PayloadAction<{ minutes: number; now: number; runId: string }>,
    ) => ({ ...state, ...startTimer(state, action.payload), sessionId: null }),
    paused: (state, action: PayloadAction<number>) => ({
      ...state,
      ...pauseTimer(state, action.payload),
    }),
    resumed: (state, action: PayloadAction<number>) => ({
      ...state,
      ...resumeTimer(state, action.payload),
    }),
    stopped: (state) => ({ ...state, ...resetTimer(state), sessionId: null }),
    modeSelected: (state, action: PayloadAction<TimerMode>) => ({
      ...state,
      ...switchMode(state, action.payload),
      sessionId: null,
    }),
    finished: (state, action: PayloadAction<number>) => ({
      ...state,
      ...finishTimer(state, action.payload),
      sessionId: null,
    }),
    sessionLinked: (state, action: PayloadAction<string>) => {
      state.sessionId = action.payload;
    },
    focusTaskSet: (state, action: PayloadAction<TimerState["focusTask"]>) => {
      state.focusTask = action.payload;
    },
    timerSignedOut: (state) => {
      state.sessionId = null;
      state.focusTask = null;
      state.stats = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadStats.fulfilled, (state, action) => {
      state.stats = action.payload;
    });
  },
});

export const loadStats = createAsyncThunk<
  Record<TimerMode, ModeStats>,
  void,
  { state: RootState }
>(
  "timer/loadStats",
  async (_, { getState }) => {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const res = await getPomodoroStats({
      since: midnight.toISOString(),
      running: getState().Timer.sessionId,
    });
    return res.data.breakdown;
  },
  { condition: (_, { getState }) => getState().User.isAuthenticated },
);

export const {
  restored,
  focusTaskSet,
  timerSignedOut,
} = timerSlice.actions;
const { started, paused, resumed, stopped, modeSelected, finished, sessionLinked } =
  timerSlice.actions;

/**
 * The timer always changes first and the server is told afterwards, so a slow
 * or failed request can never hold up the clock or the alarm.
 */
type Thunk = (dispatch: AppDispatch, getState: () => RootState) => void;

const report = (request: Promise<unknown>) =>
  request.catch((error) => console.warn("Session not synced:", error));

export const startRun = (): Thunk => async (dispatch, getState) => {
  const { Timer, Settings, User } = getState();
  const mode = Timer.mode;
  const minutes = {
    focus: Settings.timers.focusDurationTime,
    shortBreak: Settings.timers.shortBreakDuration,
    longBreak: Settings.timers.longBreakDuration,
  }[mode];
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  dispatch(started({ minutes, now: Date.now(), runId }));

  if (!User.isAuthenticated) return;
  try {
    const res = await createPomodoroSession({ type: mode, duration: minutes });
    const id: string = res.session.id;
    const now = getState().Timer;
    if (now.runId !== runId) {
      // Stopped before the server answered: don't leave an open session.
      await report(terminatePomodoroSession(id));
      return;
    }
    dispatch(sessionLinked(id));
    if (now.status === "paused") await report(pausePomodoroSession(id));
  } catch (error) {
    console.warn("Session not recorded:", error);
  }
};

export const toggleRun = (): Thunk => (dispatch, getState) => {
  const { status, sessionId } = getState().Timer;
  if (status === "idle") {
    dispatch(startRun());
  } else if (status === "running") {
    dispatch(paused(Date.now()));
    if (sessionId) void report(pausePomodoroSession(sessionId));
  } else {
    dispatch(resumed(Date.now()));
    if (sessionId) void report(resumePomodoroSession(sessionId));
  }
};

const closeSession = async (
  dispatch: AppDispatch,
  sessionId: string | null,
  close: (id: string) => Promise<unknown>,
) => {
  if (!sessionId) return;
  await report(close(sessionId));
  dispatch(loadStats());
};

export const stopRun = (): Thunk => (dispatch, getState) => {
  const { sessionId } = getState().Timer;
  dispatch(stopped());
  void closeSession(dispatch, sessionId, terminatePomodoroSession);
};

export const selectMode =
  (mode: TimerMode): Thunk =>
  (dispatch, getState) => {
    const { sessionId } = getState().Timer;
    dispatch(modeSelected(mode));
    void closeSession(dispatch, sessionId, terminatePomodoroSession);
  };

export const finishRun = (): Thunk => (dispatch, getState) => {
  const { sessionId } = getState().Timer;
  dispatch(finished(Date.now()));
  void closeSession(dispatch, sessionId, completePomodoroSession);
};

export default timerSlice.reducer;
