"use client";

import Image from "next/image";
import { useDispatch, useSelector } from "react-redux";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import catArt from "@/assets/art/cat-asleep.webp";
import { Button } from "@/components/ui/button";
import useTasks from "@/hooks/useTasks";
import { loadTasks } from "@/store/features/allTasksSlice";
import { AppDispatch, RootState } from "@/store/store";
import { TaskFilter } from "@/types/tasks";
import TaskCard from "./TaskCard";

const EMPTY: Record<TaskFilter, { title: string; text: string }> = {
  all: {
    title: "لسه مفيش مهام",
    text: "اكتب أول حاجة عايز تخلصها فوق",
  },
  active: {
    title: "مفيش حاجة وراك",
    text: "اكتب مهمة جديدة، أو استمتع باللحظة",
  },
  completed: {
    title: "لسه مخلصتش حاجة",
    text: "أول مهمة تخلصها هتلاقيها هنا",
  },
};

const TaskList = ({ sortable = false }: { sortable?: boolean }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { move } = useTasks();
  const { items, view, status } = useSelector(
    (state: RootState) => state.AllTasks,
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex(({ id }) => id === active.id);
    const to = items.findIndex(({ id }) => id === over.id);
    if (from === -1 || to === -1) return;
    const next = arrayMove(items, from, to);
    void move(items[from], next[to - 1], next[to + 1]);
  };

  if (!view || status === "loading") {
    return (
      <div role="status" aria-label="بنجيب المهام" >
        {[1, 2, 3].map((row) => (
          <div key={row} className="h-14 animate-pulse border-b border-hairline bg-muted/50" />
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <Image src={catArt} alt="" className="w-52" />
        <h3 className="text-2xl">المهام مش راضية تيجي</h3>
        <p className="text-muted-foreground">شوف النت عندك وجرّب تاني</p>
        <Button variant="outline" onClick={() => dispatch(loadTasks(view))}>
          جرّب تاني
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    const { title, text } = EMPTY[view.filter];
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <Image src={catArt} alt="" className="w-52" />
        <h3 className="mt-2 text-2xl">{title}</h3>
        <p className="text-muted-foreground">{text}</p>
      </div>
    );
  }

  return (
    <DndContext
      id="tasks"
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul >
          {items.map((task) => (
            <TaskCard key={task.id} task={task} sortable={sortable} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
};

export default TaskList;
