import { getPreset } from "@/shared/routines/presets";
import { describeSchedule } from "@/shared/routines/describe";
import type { RoutineKind } from "@/shared/routines/schema";
import type { RoutineDTO } from "@/types/routines";

const SOUNDS: Partial<Record<RoutineKind, string>> = {
  water: "/sound/water-drip.mp3",
  prayer: "/sound/prayer-reminder.mp3",
  adhkar: "/sound/prayer-reminder.mp3",
  quran: "/sound/prayer-reminder.mp3",
};

export function soundFor(kind: RoutineKind): string {
  return SOUNDS[kind] ?? "/sound/pencil-sound.mp3";
}

/** The preset's friendly description when it has one, else the schedule summary. */
export function routineSubtitle(routine: Pick<RoutineDTO, "presetKey" | "schedule">): string {
  const preset = routine.presetKey ? getPreset(routine.presetKey) : undefined;
  return preset?.description.ar ?? describeSchedule(routine.schedule);
}

export const ICON_CHOICES = [
  "💧", "👁️", "🧘", "🪑", "🕌", "🕋", "📖", "🌅",
  "🌇", "🌙", "☕", "🍎", "🚶", "💊", "📝", "🧠",
  "📞", "🎧", "🦷", "⏰",
];

const timeFormatter = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit" });
const dayTimeFormatter = new Intl.DateTimeFormat("ar-EG", {
  weekday: "long",
  hour: "numeric",
  minute: "2-digit",
});

/** "10:30 م" today, otherwise "الاتنين 10:30 م". */
export function formatFireTime(date: Date, now = new Date()): string {
  return date.toDateString() === now.toDateString()
    ? timeFormatter.format(date)
    : dayTimeFormatter.format(date);
}

/** "بعد ٥ دقايق" style countdown for the next reminder. */
export function formatRelative(date: Date, now = new Date()): string {
  const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return "دلوقتي";
  if (minutes < 60) return `بعد ${minutes} د`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `بعد ${hours} س ${rest} د` : `بعد ${hours} س`;
}
