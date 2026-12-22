import { useSyncExternalStore } from "react";

export interface Toast {
  id: number;
  message: string;
  detail?: string;
  tone: "default" | "error" | "water" | "prayer" | "timer";
  action?: { label: string; run: () => void };
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const update = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((listener) => listener());
};

export const dismissToast = (id: number) =>
  update(toasts.filter((toast) => toast.id !== id));

export const showToast = (
  message: string,
  {
    tone = "default",
    duration = 5000,
    ...rest
  }: Partial<Omit<Toast, "id" | "message">> & { duration?: number } = {},
) => {
  const id = nextId++;
  update([...toasts, { id, message, tone, ...rest }].slice(-3));
  setTimeout(() => dismissToast(id), duration);
  return id;
};

const none: Toast[] = [];
export const useToasts = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts,
    () => none,
  );
