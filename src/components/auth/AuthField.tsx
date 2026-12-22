import { ComponentProps } from "react";
import { Input } from "@/components/ui/input";

export const AuthField = ({
  name,
  label,
  problem,
  ...props
}: ComponentProps<"input"> & { name: string; label: string; problem?: string }) => (
  <div>
    <label htmlFor={name} className="block font-semibold">
      {label}
    </label>
    <Input
      id={name}
      name={name}
      dir="ltr"
      aria-invalid={!!problem}
      aria-describedby={problem ? `${name}-error` : undefined}
      {...props}
    />
    {problem && (
      <p id={`${name}-error`} className="mt-1.5 text-sm text-destructive">
        {problem}
      </p>
    )}
  </div>
);
