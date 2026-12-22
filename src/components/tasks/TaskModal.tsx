"use client";

import { FormEvent, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import useTasks from "@/hooks/useTasks";
import { ITask } from "@/types/tasks";
import { formatArabicDate } from "@/utils/date";
import SubtaskList from "./SubtaskList";

/** Task details. Closing it any way keeps what was typed. */
const TaskModal = ({ task, onClose }: { task: ITask; onClose: () => void }) => {
  const { edit, remove } = useTasks();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");

  const saveAndClose = () => {
    const changes: Partial<ITask> = {};
    const newTitle = title.trim();
    const newDescription = description.trim();
    if (newTitle && newTitle !== task.title) changes.title = newTitle;
    if (newDescription !== (task.description ?? "")) {
      changes.description = newDescription;
    }
    if (Object.keys(changes).length > 0) void edit(task.id, changes);
    onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    saveAndClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && saveAndClose()}>
      <DialogContent>
        <DialogHeader title="تفاصيل المهمة" />
        <div className="scrollbar-slim space-y-6 overflow-y-auto p-5">
          <form id="task-form" onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="task-title" className="mb-1.5 block font-semibold">
                المهمة
              </label>
              <Input
                id="task-title"
                dir="auto"
                value={title}
                maxLength={500}
                aria-invalid={!title.trim()}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="task-notes" className="mb-1.5 block font-semibold">
                ملاحظات
              </label>
              <Textarea
                id="task-notes"
                dir="auto"
                value={description}
                maxLength={2000}
                placeholder="لينك، تفاصيل، أي حاجة عايز تفتكرها"
                      onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </form>
          <SubtaskList
            subtasks={task.subtasks ?? []}
            onChange={(subtasks) => void edit(task.id, { subtasks })}
          />
          <DialogDescription className="text-sm text-muted-foreground">
            اتضافت {formatArabicDate(task.createdAt)}
          </DialogDescription>
        </div>
        <div className="flex items-center justify-between gap-3 border-t-[1.5px] p-4">
          <Button
            variant="danger"
            onClick={() => {
              onClose();
              void remove(task);
            }}
          >
            <Trash2 size={18} strokeWidth={2} /> امسحها
          </Button>
          <Button type="submit" form="task-form" className="min-w-28">
            تمام
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TaskModal;
