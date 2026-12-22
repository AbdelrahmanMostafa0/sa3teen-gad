"use client";

import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}

/** One choice out of a few, all visible. The current one is underlined. */
export const Segmented = <T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedProps<T>) => (
  <div role="group" aria-label={label} className={cn("flex gap-6", className)}>
    {options.map((option) => {
      const selected = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={selected}
          onClick={() => !selected && onChange(option.value)}
          className={cn(
            "min-h-11 whitespace-nowrap border-b-[3px] text-lg transition-colors",
            selected
              ? "border-current font-bold"
              : "border-transparent hover:border-current/40",
          )}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);
