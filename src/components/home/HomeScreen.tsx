"use client";

import { useSelector } from "react-redux";
import { Poster, Sheet, SplitPage } from "@/components/Poster";
import TimerPanel from "@/components/pomodoro/TimerPanel";
import PrayerStrip from "@/components/prayers/PrayerStrip";
import HomeTasks from "@/components/tasks/HomeTasks";
import { cn } from "@/lib/utils";
import { RootState } from "@/store/store";

const HomeScreen = () => {
  const mode = useSelector((state: RootState) => state.Timer.mode);
  const position = useSelector(
    (state: RootState) => state.Settings.ui.prayerTimesPosition,
  );
  const side = position !== "top";

  return (
    <SplitPage>
      <h1 className="sr-only">ساعتين جد: مؤقت بومودورو ومهام ومواقيت الصلاة</h1>
      <Poster
        room={mode}
        className={cn(
          "flex flex-col",
          // Prayers and timer share six rows, so the last prayer always lines
          // up with the button bar. The page is RTL: the first column is right.
          side && "lg:grid lg:grid-rows-[repeat(5,minmax(0,1fr))_auto]",
          position === "right" && "lg:grid-cols-[8rem_minmax(0,1fr)]",
          position === "left" && "lg:grid-cols-[minmax(0,1fr)_8rem]",
        )}
      >
        <PrayerStrip position={position} />
        <TimerPanel side={side} />
      </Poster>
      <Sheet>
        <HomeTasks />
      </Sheet>
    </SplitPage>
  );
};

export default HomeScreen;
