"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface CheckButtonProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  size?: "sm" | "md";
}

/** A checkbox with a touch area larger than the box you see. */
export const CheckButton = ({
  checked,
  onChange,
  label,
  size = "md",
}: CheckButtonProps) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className="group/check grid size-11 shrink-0 place-items-center rounded-full"
  >
    <span
      className={cn(
        "grid place-items-center rounded-full border-[1.5px] border-current transition-colors",
        size === "md" ? "size-7" : "size-5.5",
        checked
          ? "border-foreground bg-foreground text-background"
          : "group-hover/check:bg-current/15",
      )}
    >
      {checked && (
        <Check
          className="animate-pop"
          size={size === "md" ? 17 : 13}
          strokeWidth={3}
        />
      )}
    </span>
  </button>
);
