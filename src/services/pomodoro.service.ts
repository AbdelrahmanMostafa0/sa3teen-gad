import axios from "axios";
import { PomodoroType } from "@/types/pomodoro";

// Create a new Pomodoro session
export const createPomodoroSession = async (data: {
  type: PomodoroType;
  duration: number;
}) => {
  const response = await axios.post("/api/pomodoro", data);
  return response.data;
};

// Ping a Pomodoro session to update lastPing
export const pingPomodoroSession = async (sessionId: string) => {
  const response = await axios.patch(`/api/pomodoro/${sessionId}/ping`);
  return response.data;
};

// Pause a Pomodoro session
export const pausePomodoroSession = async (sessionId: string) => {
  const response = await axios.patch(`/api/pomodoro/${sessionId}/pause`);
  return response.data;
};

// Resume a paused Pomodoro session
export const resumePomodoroSession = async (sessionId: string) => {
  const response = await axios.patch(`/api/pomodoro/${sessionId}/resume`);
  return response.data;
};

// Complete a Pomodoro session (natural completion)
export const completePomodoroSession = async (sessionId: string) => {
  const response = await axios.patch(`/api/pomodoro/${sessionId}/complete`);
  return response.data;
};

// Terminate a Pomodoro session (early termination/cancellation)
export const terminatePomodoroSession = async (sessionId: string) => {
  const response = await axios.patch(`/api/pomodoro/${sessionId}/terminate`);
  return response.data;
};

// Get Pomodoro stats
export const getPomodoroStats = async (params: {
  since: string;
  running: string | null;
}) => {
  const response = await axios.get("/api/pomodoro/stats/today", { params });
  return response.data;
};
