"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogClose = DialogPrimitive.Close;

const DialogContent = ({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60" />
    {/* Centred with inset and margin, leaving transforms free to animate. */}
    <DialogPrimitive.Content
      dir="rtl"
      // Start on the dialog itself; otherwise the close button is highlighted.
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        (event.currentTarget as HTMLElement).focus();
      }}
      className={cn(
        "fixed inset-x-4 inset-y-0 z-50 m-auto flex h-fit max-h-[88dvh] max-w-lg animate-pop flex-col rounded-md border-[1.5px] bg-background text-foreground outline-none",
        className,
      )}
      {...props}
    >
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
);

const DialogHeader = ({ title }: { title: string }) => (
  <div className="flex items-center justify-between gap-3 border-b-[1.5px] py-2 pe-2 ps-5">
    <DialogPrimitive.Title className="font-display text-2xl">{title}</DialogPrimitive.Title>
    <DialogClose
      aria-label="اقفل"
      className="grid size-11 place-items-center rounded-full hover:bg-muted"
    >
      <X size={22} strokeWidth={2} />
    </DialogClose>
  </div>
);

const DialogDescription = DialogPrimitive.Description;

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader };
