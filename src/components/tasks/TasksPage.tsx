"use client";

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ChevronLeft, ChevronRight } from "lucide-react";
import catArt from "@/assets/art/cat-asleep.webp";
import { Sheet, SplitPage, TitlePoster } from "@/components/Poster";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { loadTasks } from "@/store/features/allTasksSlice";
import { AppDispatch, RootState } from "@/store/store";
import { TaskFilter } from "@/types/tasks";
import AddTask from "./AddTask";
import TaskList from "./TaskList";

const PAGE_SIZE = 10;
const FILTERS: { value: TaskFilter; label: string }[] = [
  { value: "all", label: "الكل" },
  { value: "active", label: "لسه" },
  { value: "completed", label: "خلصت" },
];

export default function TasksPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { view, pagination, status } = useSelector(
    (state: RootState) => state.AllTasks,
  );

  const show = (filter: TaskFilter, page: number) =>
    dispatch(loadTasks({ filter, page, limit: PAGE_SIZE }));

  useEffect(() => {
    dispatch(loadTasks({ filter: "all", page: 1, limit: PAGE_SIZE }));
  }, [dispatch]);

  const filter = view?.filter ?? "all";
  const page = view?.page ?? 1;
  // Counted here because `total` changes as tasks are added and removed.
  const pages = pagination ? Math.ceil(pagination.total / PAGE_SIZE) : 1;

  return (
    <SplitPage>
      <TitlePoster room="tasks" title="كل المهام" art={catArt} artClassName="h-[42%] sm:h-[70%] lg:h-[46%]" />
      <Sheet wide>
        <div className="space-y-5">
      <AddTask />
      <Segmented
        label="فلترة المهام"
        value={filter}
        options={FILTERS}
        onChange={(next) => show(next, 1)}
      />
      <TaskList />
      {status === "ready" && pages > 1 && (
        <nav aria-label="الصفحات" className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => show(filter, page - 1)}
          >
            <ChevronRight size={18}  /> اللي قبل
          </Button>
          <span className="text-muted-foreground">
            {page} من {pages}
          </span>
          <Button
            variant="outline"
            disabled={page >= pages}
            onClick={() => show(filter, page + 1)}
          >
            اللي بعد <ChevronLeft size={18}  />
          </Button>
        </nav>
      )}
        </div>
      </Sheet>
    </SplitPage>
  );
}
