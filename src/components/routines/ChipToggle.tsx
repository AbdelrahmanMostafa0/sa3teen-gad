"use client";

import { cn } from "@/lib/utils";

interface ChipToggleProps<T extends string | number> {
  options: { value: T; label: string }[];
  selected: T[];
  onChange: (selected: T[]) => void;
  ariaLabel: string;
}

/** A row of pill toggles for multi-select (weekdays, prayers…). */
export default function ChipToggle<T extends string | number>({
  options,
  selected,
  onChange,
  ariaLabel,
}: ChipToggleProps<T>) {
  const toggle = (value: T) =>
    onChange(
      selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value],
    );

  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = selected.includes(option.value);
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(option.value)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
