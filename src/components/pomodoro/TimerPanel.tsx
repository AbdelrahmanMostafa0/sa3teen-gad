"use client";

import { useState } from "react";
import Image, { StaticImageData } from "next/image";
import { useDispatch, useSelector } from "react-redux";
import { Pause, Play, X } from "lucide-react";
import focusArt from "@/assets/art/focus.webp";
import longBreakArt from "@/assets/art/long-break.webp";
import shortBreakArt from "@/assets/art/short-break.webp";
import { Button } from "@/components/ui/button";
import { CheckButton } from "@/components/ui/check-button";
import { Segmented } from "@/components/ui/segmented";
import { useNow } from "@/hooks/useNow";
import useTasks from "@/hooks/useTasks";
import { askForNotifications } from "@/lib/notify";
import {
  FOCUS_PER_CYCLE,
  formatClock,
  localDay,
  TimerMode,
  timeLeft,
} from "@/lib/timer";
import { cn } from "@/lib/utils";
import {
  focusTaskSet,
  selectMode,
  stopRun,
  toggleRun,
} from "@/store/features/timerSlice";
import { AppDispatch, RootState } from "@/store/store";
import ConfirmStop from "./ConfirmStop";

const MODES: { value: TimerMode; label: string }[] = [
  { value: "focus", label: "تركيز" },
  { value: "shortBreak", label: "بريك قصير" },
  { value: "longBreak", label: "بريك طويل" },
];

const ART: Record<TimerMode, StaticImageData> = {
  focus: focusArt,
  shortBreak: shortBreakArt,
  longBreak: longBreakArt,
};

/** The hand comes out of the wall, so it has to touch the edge. */
const ART_PLACE: Record<TimerMode, string> = {
  focus: "inset-x-0 mx-auto h-[56cqh]",
  shortBreak: "right-0 h-[56cqh] lg:h-[66cqh]",
  longBreak: "inset-x-0 mx-auto h-[56cqh]",
};

const formatSpent = (minutes: number) => {
  if (minutes < 60) return `${minutes} دقيقة`;
  const rest = minutes % 60;
  const hours = Math.floor(minutes / 60);
  return rest ? `${hours} س و${rest} د` : `${hours} س`;
};

const CycleDots = ({ done }: { done: number }) => (
  <p className="flex items-center gap-2.5 text-sm">
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: FOCUS_PER_CYCLE }, (_, index) => (
        <span
          key={index}
          className={cn(
            "size-3 rounded-full border-[1.5px] border-current",
            index < done && "bg-current",
          )}
        />
      ))}
    </span>
    {done >= FOCUS_PER_CYCLE
      ? "وقت البريك الطويل"
      : `${done} من ${FOCUS_PER_CYCLE} قبل البريك الطويل`}
  </p>
);

const STEPS = 12;

/** How much of the session has passed, as a printed colour scale. */
const Progress = ({ passed }: { passed: number }) => (
  <div aria-hidden className="flex h-3 w-full border-[1.5px] border-current">
    {Array.from({ length: STEPS }, (_, step) => (
      <span
        key={step}
        className="flex-1 border-e border-current last:border-e-0"
      >
        <span
          className="block h-full bg-current"
          style={{
            width: `${Math.min(1, Math.max(0, passed * STEPS - step)) * 100}%`,
          }}
        />
      </span>
    ))}
  </div>
);

/** Fixed-width cells, so the clock doesn't jitter as the digits change. */
const Digits = ({ clock, outlined }: { clock: string; outlined: boolean }) => (
  <div
    dir="ltr"
    aria-hidden
    // The font's empty space above the digits covers the mode buttons.
    className="pointer-events-none flex justify-center font-digits leading-[0.98] text-headline"
    style={{
      fontSize:
        clock.length > 5 ? "min(36cqw, 50cqh)" : "min(43cqw, 60cqh)",
      ...(outlined && {
        WebkitTextStroke: "0.012em var(--headline)",
        WebkitTextFillColor: "transparent",
      }),
    }}
  >
    {[...clock].map((char, index) => (
      <span
        key={index}
        className="text-center"
        style={{ width: char === ":" ? "0.27em" : "0.49em" }}
      >
        {char}
      </span>
    ))}
  </div>
);

const FocusTask = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { toggle } = useTasks();
  const task = useSelector((state: RootState) => state.Timer.focusTask);
  const order = useSelector(
    (state: RootState) =>
      state.AllTasks.items.find(({ id }) => id === task?.id)?.order,
  );
  if (!task) return null;

  return (
    <div className="flex items-center gap-1 border-b border-current">
      <CheckButton
        checked={false}
        onChange={() => void toggle({ ...task, order }, true)}
        label={`خلصت ${task.title}`}
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs">شغال على</p>
        <p dir="auto" className="truncate text-right font-semibold">
          {task.title}
        </p>
      </div>
      <button
        type="button"
        onClick={() => dispatch(focusTaskSet(null))}
        aria-label="شيل المهمة من المؤقت"
        className="grid size-11 place-items-center rounded-full hover:bg-current/10"
      >
        <X size={18} />
      </button>
    </div>
  );
};

const TimerPanel = ({ side }: { side: boolean }) => {
  const dispatch = useDispatch<AppDispatch>();
  const timer = useSelector((state: RootState) => state.Timer);
  const durations = useSelector((state: RootState) => state.Settings.timers);
  const [switchTo, setSwitchTo] = useState<TimerMode | null>(null);
  const now = useNow(250) ?? 0;

  const { mode, status, stats } = timer;
  const idle = status === "idle";
  const fullMs =
    60_000 *
    {
      focus: durations.focusDurationTime,
      shortBreak: durations.shortBreakDuration,
      longBreak: durations.longBreakDuration,
    }[mode];
  const remaining = idle ? fullMs : timeLeft(timer, now);
  const clock = formatClock(remaining);

  const chooseMode = (next: TimerMode) => {
    if (idle) dispatch(selectMode(next));
    else setSwitchTo(next);
  };
  const toggle = () => {
    // A click is the only moment browsers accept this question.
    if (idle) void askForNotifications();
    dispatch(toggleRun());
  };

  const streak =
    now && timer.streakDay === localDay(now) ? timer.focusStreak : 0;

  const passed = idle ? 0 : 1 - remaining / (timer.durationMs || fullMs);

  return (
    <section
      aria-label="المؤقت"
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col",
        side && "lg:row-span-full lg:grid lg:grid-rows-subgrid",
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col lg:row-span-5">
      <Segmented
        label="نوع الجلسة"
        value={mode}
        options={MODES}
        onChange={chooseMode}
        className="justify-center px-5 pt-3 sm:px-8 lg:justify-start lg:px-10"
      />

      <div className="relative h-[86vw] max-h-[24rem] [container-type:size] sm:h-[70vw] sm:max-h-[34rem] lg:h-auto lg:max-h-none lg:flex-1">
        <div role="timer" aria-label={`فاضل ${clock}`} className={cn(
            "pt-[1cqh]",
            // Leaves the right side to the hand with the tea.
            mode === "shortBreak" && "lg:ms-[24cqw]",
          )}>
          <Digits clock={clock} outlined={status === "paused"} />
        </div>
        {/* In front of the numbers, like a figure on a poster. */}
        <Image
          key={mode}
          src={ART[mode]}
          alt=""
          priority
          sizes="(min-width: 1024px) 60vw, 100vw"
          className={cn(
            "absolute bottom-0 w-auto max-w-full animate-enter object-contain object-bottom",
            ART_PLACE[mode],
          )}
        />
      </div>

      </div>

      <div className="relative z-10 grid gap-x-10 gap-y-4 border-t border-current bg-room px-5 py-5 sm:px-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:px-10">
        <div className="flex gap-3">
          <Button
            size="lg"
            className="min-w-44 flex-1 bg-on-room text-room hover:bg-on-room/85 lg:flex-none"
            onClick={toggle}
          >
            {status === "running" ? (
              <>
                <Pause size={20} fill="currentColor" /> استنى
              </>
            ) : (
              <>
                <Play size={20} fill="currentColor" />
                {idle ? "يلا نبدأ" : "كمّل"}
              </>
            )}
          </Button>
          {!idle && (
            <Button size="lg" variant="outline" className="px-6" onClick={() => dispatch(stopRun())}>
              من الأول
            </Button>
          )}
        </div>
        <div className="space-y-2.5">
          <FocusTask />
          <Progress passed={passed} />
          <div className="flex flex-wrap justify-between gap-x-6 gap-y-1">
            <CycleDots done={streak} />
            {stats && stats.focus.timeSpent > 0 && (
              <p className="text-sm">
                ركزت النهاردة <strong>{formatSpent(stats.focus.timeSpent)}</strong>
              </p>
            )}
          </div>
        </div>
      </div>

      <ConfirmStop
        open={switchTo !== null}
        onCancel={() => setSwitchTo(null)}
        onConfirm={() => {
          if (switchTo) dispatch(selectMode(switchTo));
          setSwitchTo(null);
        }}
      />
    </section>
  );
};

export default TimerPanel;
