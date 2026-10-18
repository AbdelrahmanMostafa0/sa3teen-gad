import { describeSchedule } from "./describe";
import { getPreset } from "./presets";
import type { RoutineSchedule } from "../schedule/types";

/** The preset's friendly description when it has one, else the schedule summary. */
export function routineSubtitle(routine: {
  presetKey: string | null;
  schedule: RoutineSchedule;
}): string {
  const preset = routine.presetKey ? getPreset(routine.presetKey) : undefined;
  return preset?.description.ar ?? describeSchedule(routine.schedule);
}
