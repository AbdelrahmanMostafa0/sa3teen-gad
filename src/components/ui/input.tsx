import * as React from "react";

import { cn } from "@/lib/utils";

const fieldStyle =
  "w-full rounded-none border-b-[1.5px] bg-transparent px-1 text-lg placeholder:text-muted-foreground focus-visible:border-b-[3px] focus-visible:outline-none disabled:opacity-60 aria-invalid:border-destructive";

/** With `dir="auto"` the browser treats an empty field as left-to-right. */
const direction = (dir?: string, value?: unknown) =>
  dir === "auto" && !value ? "rtl" : dir;

const Input = ({
  className,
  dir,
  ...props
}: React.ComponentProps<"input">) => (
  <input
    dir={direction(dir, props.value)}
    className={cn(fieldStyle, "h-12", className)}
    {...props}
  />
);

const Textarea = ({
  className,
  dir,
  ...props
}: React.ComponentProps<"textarea">) => (
  <textarea
    dir={direction(dir, props.value)}
    className={cn(fieldStyle, "scrollbar-slim min-h-24 py-3", className)}
    {...props}
  />
);

export { Input, Textarea };
