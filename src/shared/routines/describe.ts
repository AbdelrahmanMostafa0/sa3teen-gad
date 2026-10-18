import { parseHHMM } from "../schedule/time";
import { ALL_DAYS, PRAYER_NAMES, type Anchor, type RoutineSchedule, type Weekday } from "../schedule/types";

// Arabic copy for now; moves to the i18n message files in the UI phase.

export const WEEKDAY_LABELS_AR: Record<Weekday, string> = {
  0: "الأحد",
  1: "الاتنين",
  2: "التلات",
  3: "الأربع",
  4: "الخميس",
  5: "الجمعة",
  6: "السبت",
};

export const ANCHOR_LABELS_AR: Record<Anchor, string> = {
  Fajr: "الفجر",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
  workStart: "بداية الشغل",
  workEnd: "نهاية الشغل",
};

export function formatTime12Ar(hhmm: string): string {
  const minutes = parseHHMM(hhmm);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "ص" : "م"}`;
}

// Arabic counted nouns: 1 and 2 have their own forms, 3–10 take the plural,
// 11+ go back to the singular.
function countAr(n: number, one: string, two: string, few: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${n} ${n >= 3 && n <= 10 ? few : one}`;
}

export function formatDurationAr(minutes: number): string {
  if (minutes % 60 !== 0) return countAr(minutes, "دقيقة", "دقيقتين", "دقايق");
  return countAr(minutes / 60, "ساعة", "ساعتين", "ساعات");
}

function describeDays(days: Weekday[]): string {
  if (days.length === 0 || days.length === ALL_DAYS.length) return "كل يوم";
  // "كل جمعة", not "كل الجمعة"
  if (days.length === 1) return `كل ${WEEKDAY_LABELS_AR[days[0]].replace(/^ال/, "")}`;
  return days.map((d) => WEEKDAY_LABELS_AR[d]).join("، ");
}

function describeAnchors(anchors: Anchor[]): string {
  const allPrayers = PRAYER_NAMES.every((p) => anchors.includes(p));
  if (allPrayers && anchors.length === PRAYER_NAMES.length) return "كل صلاة";
  return anchors.map((a) => ANCHOR_LABELS_AR[a]).join("، ");
}

/** A short human-readable summary, e.g. "كل 30 دقيقة وقت الشغل". */
export function describeSchedule(schedule: RoutineSchedule): string {
  switch (schedule.type) {
    case "interval":
      return `كل ${formatDurationAr(schedule.everyMin)}${schedule.withinWorkHours ? " وقت الشغل" : ""}`;

    case "times":
      return `${describeDays(schedule.days)} الساعة ${schedule.times.map(formatTime12Ar).join(" و ")}`;

    case "anchor": {
      const what = describeAnchors(schedule.anchors);
      const days =
        schedule.days.length && schedule.days.length < 7 ? ` (${describeDays(schedule.days)})` : "";
      const { offsetMin } = schedule;
      if (offsetMin === 0) return `وقت ${what}${days}`;
      const amount = formatDurationAr(Math.abs(offsetMin));
      return `${offsetMin < 0 ? "قبل" : "بعد"} ${what} بـ ${amount}${days}`;
    }
  }
}
