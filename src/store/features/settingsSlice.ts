import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { getMySettings } from "@/services/profile";
import { mergeDeep } from "@/utils/mergeDeep";
import {
  defaultSettings,
  SettingsType,
  SettingsUpdateInput,
} from "@/types/user";

export interface SettingsState extends SettingsType {
  /** False until the server (or a failed request) has answered. */
  loaded: boolean;
}

const initialState: SettingsState = { ...defaultSettings, loaded: false };

export const getSettings = createAsyncThunk(
  "settings/getSettings",
  getMySettings,
);

const settingsSlice = createSlice({
  name: "settings",
  initialState,
  reducers: {
    settingsChanged: (state, action: PayloadAction<SettingsUpdateInput>) =>
      mergeDeep(state, action.payload),
  },
  extraReducers: (builder) => {
    builder
      .addCase(getSettings.fulfilled, (state, action) => ({
        ...mergeDeep<SettingsState>(
          { ...defaultSettings, loaded: true },
          action.payload,
        ),
        loaded: true,
      }))
      .addCase(getSettings.rejected, (state) => {
        state.loaded = true;
      });
  },
});

export const { settingsChanged } = settingsSlice.actions;
export default settingsSlice.reducer;
