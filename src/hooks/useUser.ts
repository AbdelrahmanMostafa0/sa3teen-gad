import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import axios from "axios";
import { showToast } from "@/lib/toast";
import { resetAllTasks } from "@/store/features/allTasksSlice";
import { getSettings } from "@/store/features/settingsSlice";
import { loadStats, timerSignedOut } from "@/store/features/timerSlice";
import { fetchUser, signedOut } from "@/store/features/userSlice";
import { AppDispatch, RootState } from "@/store/store";

export const useUser = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { user, loading, isAuthenticated, hasFetched } = useSelector(
    (state: RootState) => state.User,
  );

  /** Call once the server has accepted a login or registration. */
  const enter = useCallback(async () => {
    dispatch(resetAllTasks());
    await Promise.all([dispatch(fetchUser()), dispatch(getSettings())]);
    dispatch(loadStats());
    router.push("/");
  }, [dispatch, router]);

  const logout = useCallback(async () => {
    try {
      await axios.post("/api/auth/logout");
    } catch {
      showToast("ما عرفناش نسجّل خروجك. جرّب تاني", { tone: "error" });
      return;
    }
    dispatch(signedOut());
    dispatch(resetAllTasks());
    dispatch(timerSignedOut());
    dispatch(getSettings());
    router.push("/login");
  }, [dispatch, router]);

  return { user, loading, isAuthenticated, hasFetched, enter, logout };
};
