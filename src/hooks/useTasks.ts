import { useMemo } from "react";
import { useDispatch } from "react-redux";
import { showToast } from "@/lib/toast";
import { orderBetween } from "@/lib/taskOrder";
import { updateTaskOrder } from "@/services/tasksApis";
import {
  deleteTask,
  loadTasks,
  orderChanged,
  postTask,
  settleTask,
  updateTask,
} from "@/store/features/allTasksSlice";
import { focusTaskSet } from "@/store/features/timerSlice";
import store, { AppDispatch } from "@/store/store";
import { ITask } from "@/types/tasks";

/** Long enough to see the check mark before the task leaves the list. */
const SETTLE_MS = 700;

const short = (title: string) =>
  title.length > 40 ? `${title.slice(0, 40)}…` : title;

const fail = (message: string) => showToast(message, { tone: "error" });

const createActions = (dispatch: AppDispatch) => {
  /** Pulls up tasks from the next page after some have left this one. */
  const refill = () => {
    const { view, items, pagination } = store.getState().AllTasks;
    if (!view || !pagination) return;
    if (items.length === 0 && view.page > 1) {
      dispatch(loadTasks({ ...view, page: view.page - 1 }));
    } else if (pagination.total > (view.page - 1) * view.limit + items.length) {
      dispatch(loadTasks(view));
    }
  };

  const syncFocusTask = (id: string, changes: Partial<ITask> | null) => {
    const { focusTask } = store.getState().Timer;
    if (focusTask?.id !== id) return;
    if (!changes || changes.completed) dispatch(focusTaskSet(null));
    else if (changes.title) dispatch(focusTaskSet({ id, title: changes.title }));
  };

  const add = async (title: string) => {
    try {
      await dispatch(postTask({ title })).unwrap();
      return true;
    } catch {
      fail("المهمة ما اتضافتش. جرّب تاني");
      return false;
    }
  };

  const edit = async (id: string, changes: Partial<ITask>) => {
    try {
      await dispatch(updateTask({ id, changes })).unwrap();
      syncFocusTask(id, changes);
      return true;
    } catch {
      fail("التعديل ما اتحفظش. جرّب تاني");
      return false;
    }
  };

  const toggle = async (
    task: Pick<ITask, "id" | "title"> & { order?: number },
    completed: boolean,
  ) => {
    setTimeout(() => dispatch(settleTask(task.id)), SETTLE_MS);
    if (!(await edit(task.id, { completed }))) return;
    setTimeout(refill, SETTLE_MS);
    if (completed) {
      showToast("عاش! خلصت مهمة", {
        detail: short(task.title),
        action: {
          label: "رجّعها",
          run: () => void edit(task.id, { completed: false, order: task.order }),
        },
      });
    }
  };

  const remove = async (task: ITask) => {
    try {
      await dispatch(deleteTask(task.id)).unwrap();
    } catch {
      fail("المهمة ما اتمسحتش. جرّب تاني");
      return;
    }
    syncFocusTask(task.id, null);
    refill();
    showToast("المهمة اتمسحت", {
      detail: short(task.title),
      duration: 8000,
      action: {
        label: "رجّعها",
        run: () => {
          const { title, description, subtasks, completed, order } = task;
          dispatch(
            postTask({
              title,
              description: description || undefined,
              subtasks: subtasks?.map(({ title, done }) => ({ title, done })),
              completed,
              order,
            }),
          )
            .unwrap()
            .catch(() => fail("المهمة ما رجعتش. جرّب تاني"));
        },
      },
    });
  };

  /** `above` and `below` are the task's neighbours where it was dropped. */
  const move = async (task: ITask, above?: ITask, below?: ITask) => {
    const prevOrder = above?.order ?? null;
    const nextOrder = below?.order ?? null;
    dispatch(
      orderChanged({ id: task.id, order: orderBetween(prevOrder, nextOrder) }),
    );
    try {
      await updateTaskOrder({ id: task.id, prevOrder, nextOrder });
    } catch {
      dispatch(orderChanged({ id: task.id, order: task.order }));
      fail("الترتيب ما اتحفظش. جرّب تاني");
    }
  };

  return { add, edit, toggle, remove, move };
};

const useTasks = () => {
  const dispatch = useDispatch<AppDispatch>();
  return useMemo(() => createActions(dispatch), [dispatch]);
};

export default useTasks;
