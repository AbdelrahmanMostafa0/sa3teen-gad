import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { PrayerTime } from "@/lib/prayer";
import { getPrayers } from "@/services/prayerApi";

export interface PrayerData {
  /** Date and place these times are for. */
  key: string;
  times: PrayerTime[];
  timezone?: string;
}

interface PrayerState extends PrayerData {
  status: "idle" | "loading" | "failed";
}

const initialState: PrayerState = { key: "", times: [], status: "idle" };

export const prayerKey = (request: {
  city: string;
  country: string;
  date: string;
}) => `${request.date}|${request.country}|${request.city}`;

export const loadPrayers = createAsyncThunk("prayers/load", getPrayers);

const prayerSlice = createSlice({
  name: "prayer",
  initialState,
  reducers: {
    prayersRestored: (state, action: PayloadAction<PrayerData>) => ({
      ...state,
      ...action.payload,
    }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPrayers.pending, (state) => {
        state.status = "loading";
      })
      .addCase(loadPrayers.fulfilled, (state, { payload, meta }) => ({
        ...payload,
        key: prayerKey(meta.arg),
        status: "idle",
      }))
      .addCase(loadPrayers.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export const { prayersRestored } = prayerSlice.actions;
export default prayerSlice.reducer;
