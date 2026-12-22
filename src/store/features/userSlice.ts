import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { IUser } from "@/types/user";

interface UserState {
  user: IUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  /** Whether we know yet if this visitor is signed in. */
  hasFetched: boolean;
}

const initialState: UserState = {
  user: null,
  loading: false,
  isAuthenticated: false,
  hasFetched: false,
};

export const fetchUser = createAsyncThunk("user/fetchUser", async () => {
  const response = await axios.get("/api/auth/me");
  return response.data.user as IUser;
});

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    signedOut: () => ({ ...initialState, hasFetched: true }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.loading = false;
        state.hasFetched = true;
      })
      .addCase(fetchUser.rejected, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.loading = false;
        state.hasFetched = true;
      });
  },
});

export const { signedOut } = userSlice.actions;
export default userSlice.reducer;
