"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Target } from "lucide-react";
import { CheckButton } from "@/components/ui/check-button";
import useTasks from "@/hooks/useTasks";
import { cn } from "@/lib/utils";
import { focusTaskSet } from "@/store/features/timerSlice";
import { AppDispatch, RootState } from "@/store/store";
import { ITask } from "@/types/tasks";
import TaskModal from "./TaskModal";

const TaskCard = ({ task, sortable }: { task: ITask; sortable: boolean }) => {
  const dispatch = useDispatch<AppDispatch>();
  const { toggle } = useTasks();
  const [open, setOpen] = useState(false);
  const focused = useSelector(
    (state: RootState) => state.Timer.focusTask?.id === task.id,
  );
  const drag = useSortable({ id: task.id, disabled: !sortable });

  const subtasks = task.subtasks ?? [];
  const done = subtasks.filter((subtask) => subtask.done).length;

  return (
    <li
      ref={drag.setNodeRef}
      style={{
        transform: CSS.Translate.toString(drag.transform),
        transition: drag.transition,
      }}
      className={cn(
        "flex animate-rise items-center border-b border-hairline bg-background py-1",
        drag.isDragging && "relative z-10 border-[1.5px] border-line",
        focused && "bg-marker text-on-marker",
      )}
    >
      {sortable && (
        <button
          type="button"
          aria-label={`غيّر ترتيب ${task.title}`}
          className="grid h-11 w-7 shrink-0 cursor-grab touch-none place-items-center opacity-60 active:cursor-grabbing"
          {...drag.attributes}
          {...drag.listeners}
        >
          <GripVertical size={18} />
        </button>
      )}
      <CheckButton
        checked={task.completed}
        onChange={(completed) => void toggle(task, completed)}
        label={task.title}
      />
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-start"
      >
        <span
          dir="auto"
          className={cn(
            "min-w-0 flex-1 break-words py-1 text-right text-lg leading-snug",
            task.completed && "line-through opacity-55",
          )}
        >
          {task.title}
        </span>
        {subtasks.length > 0 && (
          <span
            aria-label={`${done} من ${subtasks.length} خطوات خلصت`}
            className={cn(
              "shrink-0 text-sm tabular-nums opacity-70",
              done === subtasks.length && "font-bold opacity-100",
            )}
          >
            <bdi dir="ltr">
              {done}/{subtasks.length}
            </bdi>
          </span>
        )}
      </button>
      {!task.completed && (
        <button
          type="button"
          aria-pressed={focused}
          title={focused ? "شيلها من المؤقت" : "اشتغل عليها"}
          aria-label={`اشتغل على ${task.title}`}
          onClick={() =>
            dispatch(
              focusTaskSet(focused ? null : { id: task.id, title: task.title }),
            )
          }
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full hover:bg-current/10",
            !focused && "text-muted-foreground",
          )}
        >
          <Target size={20} strokeWidth={focused ? 2.5 : 1.75} />
        </button>
      )}
      {open && <TaskModal task={task} onClose={() => setOpen(false)} />}
    </li>
  );
};

export default TaskCard;
