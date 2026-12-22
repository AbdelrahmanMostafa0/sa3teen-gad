"use client";

import * as React from "react";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";

import { cn } from "@/lib/utils";

/** RTL here also makes the arrow keys and alignment follow the page. */
const DropdownMenu = (
  props: React.ComponentProps<typeof MenuPrimitive.Root>,
) => <MenuPrimitive.Root dir="rtl" {...props} />;
const DropdownMenuTrigger = MenuPrimitive.Trigger;

const DropdownMenuContent = ({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Content>) => (
  <MenuPrimitive.Portal>
    <MenuPrimitive.Content
      sideOffset={8}
      align="end"
      className={cn(
        "z-50 min-w-44 animate-pop rounded-md border-[1.5px] bg-background p-1.5 text-foreground",
        className,
      )}
      {...props}
    />
  </MenuPrimitive.Portal>
);

const DropdownMenuItem = ({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Item>) => (
  <MenuPrimitive.Item
    className={cn(
      "flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-sm px-3 font-medium outline-none data-[highlighted]:bg-muted",
      className,
    )}
    {...props}
  />
);

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
};
