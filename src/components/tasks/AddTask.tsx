"use client";

import { FormEvent, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useTasks from "@/hooks/useTasks";

const AddTask = () => {
  const { add } = useTasks();
  const [title, setTitle] = useState("");
  const [empty, setEmpty] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = title.trim();
    if (!value) {
      setEmpty(true);
      return;
    }
    // Clear right away so the next task can be typed; restore if it fails.
    setTitle("");
    if (!(await add(value))) setTitle((current) => current || value);
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-3">
        <Input
          dir="auto"
          value={title}
          maxLength={500}
          onChange={(event) => {
            setTitle(event.target.value);
            setEmpty(false);
          }}
          placeholder="كتبت يبقى هتخلص"
          aria-label="مهمة جديدة"
          aria-invalid={empty}
          aria-describedby={empty ? "add-task-error" : undefined}
          enterKeyHint="done"
        />
        <Button type="submit" size="icon" aria-label="ضيف" className="size-12 shrink-0">
          <Plus size={22} />
        </Button>
      </div>
      {empty && (
        <p id="add-task-error" className="mt-2 text-sm text-destructive">
          لازم تكتب حاجة يا معلم
        </p>
      )}
    </form>
  );
};

export default AddTask;
