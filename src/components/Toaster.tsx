"use client";

import Image from "next/image";
import { X } from "lucide-react";
import catArt from "@/assets/art/cat-asleep.webp";
import prayerArt from "@/assets/art/prayer.webp";
import waterArt from "@/assets/art/water.webp";
import { dismissToast, Toast, useToasts } from "@/lib/toast";
import { cn } from "@/lib/utils";

const PICTURES: Partial<Record<Toast["tone"], typeof catArt>> = {
  timer: catArt,
  prayer: prayerArt,
  water: waterArt,
};

const Toaster = () => {
  const toasts = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex flex-col items-center gap-2 lg:bottom-6"
    >
      {toasts.map((toast) => {
        const picture = PICTURES[toast.tone];
        return (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto flex w-fit max-w-full animate-rise items-center gap-3 rounded-md border-[1.5px] py-1.5 pe-1.5 ps-4 sm:max-w-md",
              toast.tone === "error"
                ? "bg-background text-destructive"
                : "bg-foreground text-background",
              picture && "bg-background text-foreground",
            )}
          >
            {picture && (
              <Image src={picture} alt="" className="size-14 shrink-0 object-contain" />
            )}
            <div className="min-w-0 py-1">
              <p className="font-bold">{toast.message}</p>
              {toast.detail && (
                <p dir="auto" className="truncate text-sm opacity-75">
                  {toast.detail}
                </p>
              )}
            </div>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.run();
                  dismissToast(toast.id);
                }}
                className="h-11 shrink-0 rounded-full px-3 font-bold underline underline-offset-4 hover:bg-current/10"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="اقفل"
              className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-current/10"
            >
              <X size={18} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default Toaster;
