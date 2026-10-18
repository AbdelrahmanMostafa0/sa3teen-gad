import { getMySettings } from "@/services/profile";
import { SettingsType, defaultSettings } from "@/types/user";
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

const initialState: SettingsType = defaultSettings;
export const getSettings = createAsyncThunk(
  "settings/getSettings",
  async () => {
    const response = await getMySettings();
    const data = await response;
    return data;
  },
);
const settingsSlice = createSlice({
  name: "settings",
  initialState,
  reducers: {
    updateSettings: (state, action) => {
      return { ...state, ...action.payload };
    },
    // Timer reducers
    updateFocusDuration: (state, action) => {
      state.timers.focusDurationTime = action.payload;
    },
    updateShortBreakDuration: (state, action) => {
      state.timers.shortBreakDuration = action.payload;
    },
    updateLongBreakDuration: (state, action) => {
      state.timers.longBreakDuration = action.payload;
    },
    // Location reducers
    updateLocation: (
      state,
      action: { payload: { country: string; city: string } },
    ) => {
      state.location = action.payload;
    },
    // UI reducers
    updatePrayerTimesPosition: (state, action) => {
      state.ui.prayerTimesPosition = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getSettings.fulfilled, (state, action) => {
      return action.payload;
    });
  },
});

export default settingsSlice.reducer;
export const {
  updateFocusDuration,
  updateShortBreakDuration,
  updateLongBreakDuration,
  updateSettings,
  updatePrayerTimesPosition,
  updateLocation,
} = settingsSlice.actions;
