import { useEffect, useState } from "react";

/** Current time, refreshed every `ms`. Null until mounted, to match the server. */
export const useNow = (ms: number) => {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = setInterval(update, ms);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [ms]);
  return now;
};
