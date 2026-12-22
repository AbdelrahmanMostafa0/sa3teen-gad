"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

const Switch = ({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) => (
  <SwitchPrimitive.Root
    dir="ltr"
    className={cn(
      "inline-flex h-7 w-12 shrink-0 items-center rounded-full border-[1.5px] bg-transparent px-1 transition-colors disabled:opacity-40 data-[state=checked]:bg-foreground",
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb className="block size-4 rounded-full bg-foreground transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-background" />
  </SwitchPrimitive.Root>
);

export { Switch };
