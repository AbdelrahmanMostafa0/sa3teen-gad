export type TaskFilter = "all" | "active" | "completed";

export interface ISubtask {
  _id?: string;
  title: string;
  done: boolean;
}

/** The stored document. */
export interface ITask {
  id: string;
  _id?: string;
  title: string;
  guestId?: string;
  description?: string;
  prevTaskId?: string;
  order: number;
  nextTaskId?: string;
  subtasks?: ISubtask[];
  userId?: string;
  completed: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  completedAt?: Date | string | null;
}

export interface PaginationData {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}
