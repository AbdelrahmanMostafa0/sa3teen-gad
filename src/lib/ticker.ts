/**
 * One shared once-a-second tick. Browsers slow page timers to as little as once
 * a minute in background tabs, which would delay the alarm. Worker timers
 * aren't slowed, so the tick comes from a tiny worker when possible.
 */
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

const emit = () => listeners.forEach((listener) => listener());

const startTicking = () => {
  try {
    const source = "setInterval(() => postMessage(0), 1000)";
    const url = URL.createObjectURL(
      new Blob([source], { type: "text/javascript" }),
    );
    const worker = new Worker(url);
    worker.onmessage = emit;
    return () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };
  } catch {
    const interval = setInterval(emit, 1000);
    return () => clearInterval(interval);
  }
};

export const onTick = (listener: () => void) => {
  listeners.add(listener);
  stop ??= startTicking();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      stop = null;
    }
  };
};
