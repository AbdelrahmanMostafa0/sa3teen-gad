"use client";

import { FormEvent, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckButton } from "@/components/ui/check-button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ISubtask } from "@/types/tasks";

interface SubtaskListProps {
  subtasks: ISubtask[];
  onChange: (subtasks: ISubtask[]) => void;
}

const SubtaskList = ({ subtasks, onChange }: SubtaskListProps) => {
  const [title, setTitle] = useState("");
  // The API assigns new ids on every save, so send only what it stores.
  const update = (next: ISubtask[]) =>
    onChange(next.map(({ title, done }) => ({ title, done })));

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    update([...subtasks, { title: title.trim(), done: false }]);
    setTitle("");
  };

  return (
    <section>
      <h3 className="mb-1.5 font-sans text-base font-semibold">الخطوات</h3>
      {subtasks.length > 0 && (
        <ul className="mb-2">
          {subtasks.map((subtask, index) => (
            <li key={index} className="flex items-center gap-1">
              <CheckButton
                size="sm"
                checked={subtask.done}
                label={subtask.title}
                onChange={(done) =>
                  update(
                    subtasks.map((item, i) =>
                      i === index ? { ...item, done } : item,
                    ),
                  )
                }
              />
              <span
                dir="auto"
                className={cn(
                  "min-w-0 flex-1 break-words text-right",
                  subtask.done && "text-muted-foreground line-through",
                )}
              >
                {subtask.title}
              </span>
              <button
                type="button"
                aria-label={`امسح ${subtask.title}`}
                onClick={() => update(subtasks.filter((_, i) => i !== index))}
                className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X size={17} strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex gap-2">
        <Input
          dir="auto"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="قسّمها لخطوات صغيرة"
          aria-label="خطوة جديدة"
          className="h-11"
        />
        <Button type="submit" size="icon" variant="outline" aria-label="ضيف خطوة" className="shrink-0">
          <Plus size={19} strokeWidth={2} />
        </Button>
      </form>
    </section>
  );
};

export default SubtaskList;
