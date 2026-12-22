import axios from "axios";
import { CharacterPose, SettingsUpdateInput } from "@/types/user";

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

export const uploadCharacter = async (pose: CharacterPose, image: Blob) => {
  const response = await axios.put(`/api/user/character/${pose}`, image, {
    headers: { "Content-Type": image.type },
  });
  return response.data.url as string;
};

export const deleteCharacter = async (pose: CharacterPose) => {
  await axios.delete(`/api/user/character/${pose}`);
};
