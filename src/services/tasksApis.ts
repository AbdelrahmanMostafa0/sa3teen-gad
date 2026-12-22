import axios from "axios";
import { ITask, PaginationData, TaskFilter } from "@/types/tasks";

const LIST_PATHS: Record<TaskFilter, string> = {
  all: "/api/tasks/all",
  active: "/api/tasks/incompleted",
  completed: "/api/tasks/completed",
};

export const getTasks = async ({
  filter,
  page,
  limit,
}: {
  filter: TaskFilter;
  page: number;
  limit: number;
}): Promise<{ tasks: ITask[]; pagination: PaginationData }> => {
  const response = await axios.get(LIST_PATHS[filter], {
    params: { page, limit },
  });
  return response.data;
};

export const createTask = async (task: Partial<ITask>): Promise<ITask> => {
  const response = await axios.post("/api/tasks", task);
  return response.data.task;
};

export const updateTask = async (
  id: string,
  changes: Partial<ITask>,
): Promise<ITask> => {
  const response = await axios.patch(`/api/tasks/${id}`, changes);
  return response.data.task;
};

export const deleteTask = async (id: string) => {
  await axios.delete(`/api/tasks/${id}`);
};

export const updateTaskOrder = async ({
  id,
  prevOrder,
  nextOrder,
}: {
  id: string;
  prevOrder: number | null;
  nextOrder: number | null;
}): Promise<ITask> => {
  const response = await axios.patch(`/api/tasks/reorder/${id}`, {
    prevOrder,
    nextOrder,
  });
  return response.data.task;
};
