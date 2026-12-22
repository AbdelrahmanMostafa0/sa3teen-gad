import axios from "axios";
import { SettingsUpdateInput } from "@/types/user";

export const updateProfile = async (data: { fullName: string }) => {
  const response = await axios.put("/api/auth/me", data);
  return response.data.user;
};

export const getMySettings = async () => {
  const response = await axios.get("/api/user/settings");
  return response.data;
};

export const updateSettings = async (data: SettingsUpdateInput) => {
  const response = await axios.put("/api/user/settings", data);
  return response.data;
};
