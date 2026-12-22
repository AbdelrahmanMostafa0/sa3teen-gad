"use client";

import { useSelector } from "react-redux";
import { useNow } from "@/hooks/useNow";
import {
  formatTime12,
  minuteOfDayIn,
  nextPrayer,
  PRAYER_LABELS,
  PRAYER_SLOTS,
} from "@/lib/prayer";
import { cn } from "@/lib/utils";
import { RootState } from "@/store/store";

/** "بعد 20 د", or "بعد 1:20" from an hour up. */
const formatWait = (minutes: number) =>
  minutes < 60
    ? `بعد ${minutes} د`
    : `بعد ${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** Today's prayer times on the poster, with the next one marked. */
const PrayerStrip = ({ position }: { position: "top" | "left" | "right" }) => {
  const side = position !== "top";
  const { times, timezone, status } = useSelector(
    (state: RootState) => state.Prayers,
  );
  const now = useNow(10_000);
  const next = now ? nextPrayer(times, minuteOfDayIn(now, timezone)) : null;

  if (times.length === 0 && status === "failed") {
    return (
      <p
        className={cn(
          "border-y border-current px-5 py-3 text-center text-sm",
          side && "lg:row-span-full lg:border-b-0",
          position === "left" && "lg:order-last",
        )}
      >
        مواقيت الصلاة مش راضية تيجي دلوقتي. هنجرّب تاني كل دقيقة
      </p>
    );
  }

  return (
    <ul
      aria-label="مواقيت الصلاة"
      className={cn(
        "grid shrink-0 grid-cols-6 divide-x divide-current border-y border-current bg-room rtl:divide-x-reverse [&>*]:border-current",
        side &&
          "lg:row-span-full lg:grid-cols-1 lg:grid-rows-subgrid lg:divide-x-0 lg:border-b-0 lg:[&>*+*]:border-t",
        position === "right" && "lg:border-e",
        position === "left" && "lg:order-last lg:border-s",
      )}
    >
      {PRAYER_SLOTS.map((name) => {
        const time = times.find((prayer) => prayer.name === name)?.time;
        const isNext = next?.name === name;
        return (
          <li
            key={name}
            aria-current={isNext || undefined}
            className={cn(
              "flex min-h-15 flex-col items-center justify-center px-0.5 py-1.5 text-center text-[13px] leading-snug sm:text-sm",
              isNext && "bg-on-room text-room",
            )}
          >
            <span>
              {PRAYER_LABELS[name]}
              {isNext && next && (
                <span className="block text-[11px] sm:ms-1.5 sm:inline sm:text-xs">
                  {formatWait(next.minutes)}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap font-bold sm:text-base">
              {time ? formatTime12(time) : "--:--"}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export default PrayerStrip;
