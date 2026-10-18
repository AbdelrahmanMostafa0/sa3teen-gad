import { PRAYER_NAMES } from "../schedule/types";
import { DEFAULT_DELIVERY, type RoutineData } from "./schema";

export interface RoutinePreset {
  key: string;
  title: { ar: string; en: string };
  description: { ar: string; en: string };
  routine: Omit<RoutineData, "title" | "presetKey">;
}

const deliver = (overrides: Partial<RoutineData["delivery"]> = {}) => ({
  ...DEFAULT_DELIVERY,
  ...overrides,
});

export const ROUTINE_PRESETS: RoutinePreset[] = [
  {
    key: "water",
    title: { ar: "اشرب مياه", en: "Drink water" },
    description: {
      ar: "كوباية كل نص ساعة وأنت شغال، والهدف ٨ في اليوم",
      en: "A glass every 30 minutes while you work, aiming for 8 a day",
    },
    routine: {
      icon: "💧",
      kind: "water",
      schedule: { type: "interval", everyMin: 30, withinWorkHours: true },
      delivery: deliver({ deferDuringFocus: true }),
      dailyGoal: 8,
      enabled: true,
    },
  },
  {
    key: "eyes",
    title: { ar: "ريّح عينك (20-20-20)", en: "Eye break (20-20-20)" },
    description: {
      ar: "كل ٢٠ دقيقة بص على حاجة بعيدة ٢٠ قدم لمدة ٢٠ ثانية",
      en: "Every 20 minutes, look 20 feet away for 20 seconds",
    },
    routine: {
      icon: "👁️",
      kind: "eyes",
      schedule: { type: "interval", everyMin: 20, withinWorkHours: true },
      delivery: deliver({ sound: false }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "stretch",
    title: { ar: "قوم اتمطع", en: "Stand up and stretch" },
    description: {
      ar: "كل ساعة قوم من مكانك دقيقتين وحرّك جسمك",
      en: "Get up for two minutes every hour",
    },
    routine: {
      icon: "🧘",
      kind: "stretch",
      schedule: { type: "interval", everyMin: 60, withinWorkHours: true },
      delivery: deliver({ deferDuringFocus: true }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "posture",
    title: { ar: "اتعدل في قعدتك", en: "Posture check" },
    description: {
      ar: "ضهرك مفرود، كتافك مرتاحة، والشاشة قد عينك",
      en: "Back straight, shoulders relaxed, screen at eye level",
    },
    routine: {
      icon: "🪑",
      kind: "posture",
      schedule: { type: "interval", everyMin: 45, withinWorkHours: true },
      delivery: deliver({ sound: false }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "prayer-pre",
    title: { ar: "الصلاة قربت", en: "Prayer is coming up" },
    description: {
      ar: "تنبيه قبل كل صلاة بـ ١٠ دقايق عشان تلحق تخلّص اللي في إيدك",
      en: "A heads-up 10 minutes before each prayer to wrap up",
    },
    routine: {
      icon: "🕌",
      kind: "prayer",
      schedule: { type: "anchor", anchors: [...PRAYER_NAMES], offsetMin: -10, days: [] },
      delivery: deliver({ bypassQuietHours: true }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "prayer-adhan",
    title: { ar: "وقت الصلاة", en: "Time to pray" },
    description: {
      ar: "تنبيه وقت الأذان بالظبط",
      en: "A reminder right at the adhan",
    },
    routine: {
      icon: "🕋",
      kind: "prayer",
      schedule: { type: "anchor", anchors: [...PRAYER_NAMES], offsetMin: 0, days: [] },
      delivery: deliver({ bypassQuietHours: true }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "adhkar-morning",
    title: { ar: "أذكار الصباح", en: "Morning adhkar" },
    description: {
      ar: "بعد الفجر بنص ساعة",
      en: "30 minutes after Fajr",
    },
    routine: {
      icon: "🌅",
      kind: "adhkar",
      schedule: { type: "anchor", anchors: ["Fajr"], offsetMin: 30, days: [] },
      delivery: deliver({ bypassQuietHours: true, deferDuringFocus: true }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "adhkar-evening",
    title: { ar: "أذكار المساء", en: "Evening adhkar" },
    description: {
      ar: "بعد العصر بنص ساعة",
      en: "30 minutes after Asr",
    },
    routine: {
      icon: "🌇",
      kind: "adhkar",
      schedule: { type: "anchor", anchors: ["Asr"], offsetMin: 30, days: [] },
      delivery: deliver({ deferDuringFocus: true }),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "kahf",
    title: { ar: "سورة الكهف", en: "Surat Al-Kahf" },
    description: {
      ar: "كل جمعة الساعة ١٠ الصبح",
      en: "Every Friday at 10 AM",
    },
    routine: {
      icon: "📖",
      kind: "quran",
      schedule: { type: "times", times: ["10:00"], days: [5] },
      delivery: deliver(),
      dailyGoal: null,
      enabled: true,
    },
  },
  {
    key: "wrap-up",
    title: { ar: "قفّل يومك", en: "Wrap up your day" },
    description: {
      ar: "قبل آخر الشغل بربع ساعة: راجع اللي خلصته وجهّز مهام بكرة",
      en: "15 minutes before you finish: review today, plan tomorrow",
    },
    routine: {
      icon: "🌙",
      kind: "custom",
      schedule: { type: "anchor", anchors: ["workEnd"], offsetMin: -15, days: [] },
      delivery: deliver({ deferDuringFocus: true }),
      dailyGoal: null,
      enabled: true,
    },
  },
];

export function getPreset(key: string): RoutinePreset | undefined {
  return ROUTINE_PRESETS.find((p) => p.key === key);
}

export function routineFromPreset(preset: RoutinePreset, locale: "ar" | "en" = "ar"): RoutineData {
  return { ...structuredClone(preset.routine), title: preset.title[locale], presetKey: preset.key };
}
