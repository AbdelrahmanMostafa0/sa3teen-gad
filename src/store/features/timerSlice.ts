import { createSlice, PayloadAction } from "@reduxjs/toolkit";

type TimerType = "focus" | "shortBreak" | "longBreak";

interface TimerState {
  activeTab: TimerType;
  /** The session currently counting down, if any (guests included). */
  running: { type: TimerType; endsAt: number } | null;
}

const initialState: TimerState = {
  activeTab: "focus",
  running: null,
};

const timerSlice = createSlice({
  name: "timer",
  initialState,
  reducers: {
    setActiveTab: (state, action: PayloadAction<TimerType>) => {
      state.activeTab = action.payload;
    },
    setTimerRunning: (state, action: PayloadAction<TimerState["running"]>) => {
      state.running = action.payload;
    },
  },
});

export const { setActiveTab, setTimerRunning } = timerSlice.actions;
export default timerSlice.reducer;
