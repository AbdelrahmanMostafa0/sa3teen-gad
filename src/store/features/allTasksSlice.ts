import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import * as api from "@/services/tasksApis";
import { ITask, PaginationData, TaskFilter } from "@/types/tasks";

export interface TaskView {
  filter: TaskFilter;
  page: number;
  limit: number;
}

interface TasksState {
  /** The list on screen. Home and /tasks both show a view of this. */
  items: ITask[];
  view: TaskView | null;
  pagination: PaginationData | null;
  status: "loading" | "ready" | "error";
  listRequest: string | null;
  /** Newest edit per task, so an older reply can't overwrite it. */
  latestEdit: Record<string, string>;
  /** What to restore if a request fails, by request id. */
  undo: Record<string, { task: ITask; index: number }>;
}

const initialState: TasksState = {
  items: [],
  view: null,
  pagination: null,
  status: "loading",
  listRequest: null,
  latestEdit: {},
  undo: {},
};

export const loadTasks = createAsyncThunk("tasks/load", api.getTasks);
export const postTask = createAsyncThunk("tasks/create", api.createTask);
export const updateTask = createAsyncThunk(
  "tasks/update",
  ({ id, changes }: { id: string; changes: Partial<ITask> }) =>
    api.updateTask(id, changes),
);
export const deleteTask = createAsyncThunk("tasks/delete", api.deleteTask);

const belongs = (task: ITask, filter: TaskFilter) =>
  filter === "all" || task.completed === (filter === "completed");

const sortItems = (state: TasksState) => {
  if (state.view?.filter === "completed") return;
  state.items.sort(
    (a, b) =>
      Number(a.completed) - Number(b.completed) || b.order - a.order,
  );
};

const changeTotal = (state: TasksState, by: number) => {
  if (state.pagination) state.pagination.total += by;
};

const insert = (state: TasksState, task: ITask) => {
  if (!state.view || !belongs(task, state.view.filter)) return;
  changeTotal(state, 1);
  if (state.view.page !== 1) return;
  state.items.unshift(task);
  sortItems(state);
};

const take = (state: TasksState, id: string) => {
  const index = state.items.findIndex((task) => task.id === id);
  if (index === -1) return null;
  const [task] = state.items.splice(index, 1);
  changeTotal(state, -1);
  return { task, index };
};

const allTasksSlice = createSlice({
  name: "allTasks",
  initialState,
  reducers: {
    resetAllTasks: () => initialState,
    /** Drops a task that no longer fits the view, once its animation is done. */
    settleTask: (state, action: PayloadAction<string>) => {
      const task = state.items.find(({ id }) => id === action.payload);
      if (task && state.view && !belongs(task, state.view.filter)) {
        take(state, task.id);
      }
    },
    orderChanged: (
      state,
      action: PayloadAction<{ id: string; order: number }>,
    ) => {
      const task = state.items.find(({ id }) => id === action.payload.id);
      if (!task) return;
      task.order = action.payload.order;
      sortItems(state);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadTasks.pending, (state, { meta }) => {
        const same =
          state.view?.filter === meta.arg.filter &&
          state.view.page === meta.arg.page &&
          state.view.limit === meta.arg.limit;
        if (!same || state.status === "error") {
          state.items = [];
          state.status = "loading";
        }
        state.view = meta.arg;
        state.listRequest = meta.requestId;
      })
      .addCase(loadTasks.fulfilled, (state, { payload, meta }) => {
        if (state.listRequest !== meta.requestId) return;
        state.items = payload.tasks;
        state.pagination = payload.pagination;
        state.status = "ready";
      })
      .addCase(loadTasks.rejected, (state, { meta }) => {
        if (state.listRequest !== meta.requestId) return;
        // Keep showing what we have if only a background refresh failed.
        if (state.status === "loading") state.status = "error";
      })
      .addCase(postTask.fulfilled, (state, { payload }) => {
        insert(state, payload);
      })
      .addCase(updateTask.pending, (state, { meta }) => {
        const { id, changes } = meta.arg;
        state.latestEdit[id] = meta.requestId;
        const index = state.items.findIndex((task) => task.id === id);
        if (index === -1) return;
        state.undo[meta.requestId] = {
          task: { ...state.items[index] },
          index,
        };
        Object.assign(state.items[index], changes);
      })
      .addCase(updateTask.fulfilled, (state, { payload, meta }) => {
        const { id } = meta.arg;
        delete state.undo[meta.requestId];
        if (state.latestEdit[id] !== meta.requestId) return;
        delete state.latestEdit[id];
        const index = state.items.findIndex((task) => task.id === id);
        if (index === -1) insert(state, payload);
        else state.items[index] = payload;
      })
      .addCase(updateTask.rejected, (state, { meta }) => {
        const { id } = meta.arg;
        const undo = state.undo[meta.requestId];
        delete state.undo[meta.requestId];
        if (state.latestEdit[id] !== meta.requestId) return;
        delete state.latestEdit[id];
        if (!undo) return;
        const index = state.items.findIndex((task) => task.id === id);
        if (index === -1) insert(state, undo.task);
        else state.items[index] = undo.task;
      })
      .addCase(deleteTask.pending, (state, { meta }) => {
        const taken = take(state, meta.arg);
        if (taken) state.undo[meta.requestId] = taken;
      })
      .addCase(deleteTask.fulfilled, (state, { meta }) => {
        delete state.undo[meta.requestId];
      })
      .addCase(deleteTask.rejected, (state, { meta }) => {
        const undo = state.undo[meta.requestId];
        delete state.undo[meta.requestId];
        if (!undo) return;
        state.items.splice(undo.index, 0, undo.task);
        changeTotal(state, 1);
      });
  },
});

export const { resetAllTasks, settleTask, orderChanged } =
  allTasksSlice.actions;
export default allTasksSlice.reducer;
