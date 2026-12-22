"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";

interface StepperProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}

/** A number you can nudge with buttons or type exactly. */
export const Stepper = ({
  id,
  label,
  value,
  min,
  max,
  step = 5,
  unit = "دقيقة",
  onChange,
}: StepperProps) => {
  // Text while typing, so clearing the field isn't read as zero.
  const [draft, setDraft] = useState<string | null>(null);

  const set = (next: number) => {
    const allowed = Math.min(max, Math.max(min, Math.round(next)));
    if (allowed !== value) onChange(allowed);
  };
  const commit = () => {
    if (draft !== null && draft.trim() !== "" && !Number.isNaN(Number(draft))) {
      set(Number(draft));
    }
    setDraft(null);
  };
  // Buttons land on round numbers: 12 goes to 15 or 10.
  const up = () => set((Math.floor(value / step) + 1) * step);
  const down = () => set((Math.ceil(value / step) - 1) * step);

  const button =
    "grid size-11 place-items-center hover:bg-muted disabled:opacity-35";

  return (
    <div className="flex items-center gap-2">
      <div className="flex overflow-hidden rounded-full border-[1.5px]">
        <button
          type="button"
          className={button}
          onClick={up}
          disabled={value >= max}
          aria-label={`زوّد ${label}`}
        >
          <Plus size={18} strokeWidth={2.25} />
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={draft ?? value}
          onChange={(event) =>
            setDraft(event.target.value.replace(/[^\d]/g, ""))
          }
          onBlur={commit}
          onKeyDown={(event) => event.key === "Enter" && commit()}
          className="w-12 bg-transparent text-center text-lg font-semibold tabular-nums"
        />
        <button
          type="button"
          className={button}
          onClick={down}
          disabled={value <= min}
          aria-label={`قلّل ${label}`}
        >
          <Minus size={18} strokeWidth={2.25} />
        </button>
      </div>
      <span className="text-sm text-muted-foreground">{unit}</span>
    </div>
  );
};
