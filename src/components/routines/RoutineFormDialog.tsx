"use client";

import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useScheduleContext } from "@/hooks/useScheduleContext";
import { ANCHOR_LABELS_AR, WEEKDAY_LABELS_AR, describeSchedule } from "@/shared/routines/describe";
import { routineUpcomingFires } from "@/shared/routines/next";
import { DEFAULT_DELIVERY, createRoutineSchema, type RoutineData } from "@/shared/routines/schema";
import {
  ALL_DAYS,
  PRAYER_NAMES,
  type Anchor,
  type RoutineSchedule,
  type Weekday,
} from "@/shared/schedule/types";
import type { AppDispatch } from "@/store/store";
import { createRoutine, updateRoutine } from "@/store/features/routinesSlice";
import type { RoutineDTO } from "@/types/routines";
import ChipToggle from "./ChipToggle";
import { ICON_CHOICES, formatFireTime } from "./routineMeta";

type ScheduleType = RoutineSchedule["type"];

const DEFAULT_SCHEDULES: Record<ScheduleType, RoutineSchedule> = {
  interval: { type: "interval", everyMin: 30, withinWorkHours: true },
  times: { type: "times", times: ["09:00"], days: [] },
  anchor: { type: "anchor", anchors: ["Dhuhr"], offsetMin: -10, days: [] },
};

const SCHEDULE_TABS: { type: ScheduleType; label: string; hint: string }[] = [
  { type: "interval", label: "كل فترة", hint: "زي المياه وراحة العين" },
  { type: "times", label: "مواعيد ثابتة", hint: "زي الكهف يوم الجمعة" },
  { type: "anchor", label: "مع الصلاة أو الشغل", hint: "قبل أو بعد الأذان" },
];

const DAY_OPTIONS = ALL_DAYS.map((d) => ({ value: d, label: WEEKDAY_LABELS_AR[d] }));
const ANCHOR_OPTIONS = ([...PRAYER_NAMES, "workStart", "workEnd"] as Anchor[]).map((a) => ({
  value: a,
  label: ANCHOR_LABELS_AR[a],
}));
const INTERVAL_CHIPS = [20, 30, 45, 60, 90];

const DELIVERY_OPTIONS: { key: keyof RoutineData["delivery"]; label: string; hint: string }[] = [
  { key: "sound", label: "صوت", hint: "صوت خفيف مع التذكير" },
  { key: "notification", label: "إشعار على الجهاز", hint: "لو التاب مش قدامك" },
  { key: "deferDuringFocus", label: "استنى البريك", hint: "ميقطعش جلسة التركيز، ويفكرك أول ما تخلص" },
  { key: "bypassQuietHours", label: "حتى في ساعات الهدوء", hint: "زي تنبيه الفجر" },
];

export type RoutineDraft = Omit<RoutineData, "presetKey"> & { presetKey: string | null };

const blankDraft = (): RoutineDraft => ({
  title: "",
  icon: "⏰",
  kind: "custom",
  schedule: DEFAULT_SCHEDULES.interval,
  delivery: { ...DEFAULT_DELIVERY },
  dailyGoal: null,
  enabled: true,
  presetKey: null,
});

interface RoutineFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Existing routine to edit, or a starting draft (e.g. from a preset). */
  routine?: RoutineDTO | null;
  draft?: RoutineDraft | null;
}

export default function RoutineFormDialog({
  open,
  onOpenChange,
  routine,
  draft: initialDraft,
}: RoutineFormDialogProps) {
  const dispatch = useDispatch<AppDispatch>();
  const ctx = useScheduleContext();
  const [draft, setDraft] = useState<RoutineDraft>(blankDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (routine) {
      const { title, icon, kind, schedule, delivery, dailyGoal, enabled, presetKey } = routine;
      setDraft({ title, icon, kind, schedule, delivery, dailyGoal, enabled, presetKey });
    } else {
      setDraft(initialDraft ?? blankDraft());
    }
  }, [open, routine, initialDraft]);

  const set = <K extends keyof RoutineDraft>(key: K, value: RoutineDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setSchedule = (schedule: RoutineSchedule) => set("schedule", schedule);
  const { schedule } = draft;

  const parsed = useMemo(() => createRoutineSchema.safeParse(draft), [draft]);

  const preview = useMemo(() => {
    if (!parsed.success) return [];
    return routineUpcomingFires(
      { enabled: true, schedule: parsed.data.schedule, delivery: parsed.data.delivery },
      ctx,
      4,
    );
  }, [parsed, ctx]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.success) {
      setError(
        parsed.error.issues.some((i) => i.path[0] === "title")
          ? "اكتب اسم للروتين"
          : "راجع المواعيد، فيه حاجة ناقصة",
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (routine) {
        await dispatch(updateRoutine({ id: routine.id, changes: parsed.data })).unwrap();
      } else {
        await dispatch(createRoutine(parsed.data)).unwrap();
      }
      onOpenChange(false);
    } catch {
      setError("محصلش حفظ، جرب تاني");
    } finally {
      setSaving(false);
    }
  };

  const offsetDirection = schedule.type === "anchor" ? Math.sign(schedule.offsetMin) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeBtn={false}
        dir="rtl"
        className="max-w-xl max-h-[90vh] overflow-y-auto minimal-scrollbar"
      >
        <form onSubmit={submit} className="space-y-6">
          <div>
            <DialogTitle className="text-xl font-bold">
              {routine ? "تعديل الروتين" : "روتين جديد"}
            </DialogTitle>
            <DialogDescription className="mt-1">
              {parsed.success ? describeSchedule(parsed.data.schedule) : "حدد إمتى نفكرك"}
            </DialogDescription>
          </div>

          {/* Name + icon */}
          <div className="space-y-3">
            <Label htmlFor="routine-title" className="font-bold">
              الاسم
            </Label>
            <div className="flex gap-2">
              <span className="flex h-10 w-12 items-center justify-center rounded-md border text-2xl">
                {draft.icon}
              </span>
              <Input
                id="routine-title"
                value={draft.title}
                maxLength={60}
                placeholder="مثلاً: اشرب مياه"
                onChange={(e) => set("title", e.target.value)}
                autoFocus={!routine}
              />
            </div>
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="الأيقونة">
              {ICON_CHOICES.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  role="radio"
                  aria-checked={draft.icon === icon}
                  onClick={() => set("icon", icon)}
                  className={cn(
                    "h-9 w-9 rounded-md text-xl transition-colors hover:bg-accent",
                    draft.icon === icon && "bg-accent ring-2 ring-ring",
                  )}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          {/* Schedule type */}
          <div className="space-y-3">
            <Label className="font-bold">إمتى؟</Label>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="نوع الميعاد">
              {SCHEDULE_TABS.map((tab) => (
                <button
                  key={tab.type}
                  type="button"
                  role="radio"
                  aria-checked={schedule.type === tab.type}
                  onClick={() =>
                    schedule.type !== tab.type && setSchedule(DEFAULT_SCHEDULES[tab.type])
                  }
                  className={cn(
                    "rounded-lg border p-3 text-start transition-colors",
                    schedule.type === tab.type
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-accent/50",
                  )}
                >
                  <span className="block text-sm font-bold">{tab.label}</span>
                  <span className="block text-xs text-muted-foreground mt-1">{tab.hint}</span>
                </button>
              ))}
            </div>

            {schedule.type === "interval" && (
              <div className="space-y-3 rounded-lg bg-muted/40 p-4">
                <div className="flex items-center gap-3">
                  <Label htmlFor="every-min" className="whitespace-nowrap">
                    كل
                  </Label>
                  <Input
                    id="every-min"
                    type="number"
                    min={5}
                    max={480}
                    className="w-24"
                    value={schedule.everyMin || ""}
                    onChange={(e) => setSchedule({ ...schedule, everyMin: Number(e.target.value) })}
                  />
                  <span>دقيقة</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {INTERVAL_CHIPS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSchedule({ ...schedule, everyMin: m })}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs",
                        schedule.everyMin === m
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {m} د
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between gap-3">
                  <span className="text-sm">وقت الشغل بس</span>
                  <Switch
                    checked={schedule.withinWorkHours}
                    onCheckedChange={(v) => setSchedule({ ...schedule, withinWorkHours: v })}
                  />
                </label>
              </div>
            )}

            {schedule.type === "times" && (
              <div className="space-y-3 rounded-lg bg-muted/40 p-4">
                <div className="space-y-2">
                  {schedule.times.map((time, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        type="time"
                        className="w-36"
                        value={time}
                        aria-label={`الميعاد ${i + 1}`}
                        onChange={(e) => {
                          const times = [...schedule.times];
                          times[i] = e.target.value;
                          setSchedule({ ...schedule, times });
                        }}
                      />
                      {schedule.times.length > 1 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label="حذف الميعاد"
                          onClick={() =>
                            setSchedule({
                              ...schedule,
                              times: schedule.times.filter((_, j) => j !== i),
                            })
                          }
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  ))}
                  {schedule.times.length < 12 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSchedule({ ...schedule, times: [...schedule.times, "12:00"] })}
                    >
                      <Plus />
                      ميعاد كمان
                    </Button>
                  )}
                </div>
                <DaysField
                  days={schedule.days}
                  onChange={(days) => setSchedule({ ...schedule, days })}
                />
              </div>
            )}

            {schedule.type === "anchor" && (
              <div className="space-y-4 rounded-lg bg-muted/40 p-4">
                <ChipToggle
                  ariaLabel="مرتبط بـ"
                  options={ANCHOR_OPTIONS}
                  selected={schedule.anchors}
                  onChange={(anchors) => setSchedule({ ...schedule, anchors })}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="قبل أو بعد"
                    className="h-10 rounded-md border bg-background px-3 text-sm"
                    value={offsetDirection}
                    onChange={(e) => {
                      const dir = Number(e.target.value);
                      const amount = Math.abs(schedule.offsetMin) || 10;
                      setSchedule({ ...schedule, offsetMin: dir * amount });
                    }}
                  >
                    <option value={-1}>قبلها بـ</option>
                    <option value={0}>في الوقت بالظبط</option>
                    <option value={1}>بعدها بـ</option>
                  </select>
                  {offsetDirection !== 0 && (
                    <>
                      <Input
                        type="number"
                        min={1}
                        max={180}
                        className="w-24"
                        aria-label="عدد الدقايق"
                        value={Math.abs(schedule.offsetMin) || ""}
                        onChange={(e) =>
                          setSchedule({
                            ...schedule,
                            offsetMin: offsetDirection * Number(e.target.value),
                          })
                        }
                      />
                      <span>دقيقة</span>
                    </>
                  )}
                </div>
                <DaysField
                  days={schedule.days}
                  onChange={(days) => setSchedule({ ...schedule, days })}
                />
              </div>
            )}
          </div>

          {/* Preview */}
          <div className="space-y-2">
            <Label className="font-bold">التذكيرات الجاية</Label>
            {preview.length ? (
              <ul className="flex flex-wrap gap-2 text-sm">
                {preview.map((t) => (
                  <li key={t.getTime()} className="rounded-md bg-secondary px-2.5 py-1 tabular-nums">
                    {formatFireTime(t)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {parsed.success
                  ? "مفيش تذكيرات في الأسبوعين الجايين بالإعدادات دي (راجع ساعات الشغل والهدوء)"
                  : "كمّل البيانات عشان نعرض المواعيد"}
              </p>
            )}
          </div>

          {/* Goal + delivery */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Label htmlFor="daily-goal" className="font-bold whitespace-nowrap">
                هدف يومي
              </Label>
              <Input
                id="daily-goal"
                type="number"
                min={1}
                max={50}
                placeholder="اختياري"
                className="w-28"
                value={draft.dailyGoal ?? ""}
                onChange={(e) => set("dailyGoal", e.target.value ? Number(e.target.value) : null)}
              />
              <span className="text-sm text-muted-foreground">مرة في اليوم</span>
            </div>
            <div className="divide-y rounded-lg border">
              {DELIVERY_OPTIONS.map((opt) => (
                <label key={opt.key} className="flex items-center justify-between gap-4 p-3">
                  <span>
                    <span className="block text-sm font-medium">{opt.label}</span>
                    <span className="block text-xs text-muted-foreground">{opt.hint}</span>
                  </span>
                  <Switch
                    checked={draft.delivery[opt.key]}
                    onCheckedChange={(v) => set("delivery", { ...draft.delivery, [opt.key]: v })}
                  />
                </label>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? "جاري الحفظ..." : routine ? "حفظ التعديلات" : "إضافة الروتين"}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DaysField({ days, onChange }: { days: Weekday[]; onChange: (days: Weekday[]) => void }) {
  const everyDay = days.length === 0;
  return (
    <div className="space-y-2">
      <label className="flex items-center justify-between gap-3">
        <span className="text-sm">كل يوم</span>
        <Switch checked={everyDay} onCheckedChange={(v) => onChange(v ? [] : [0, 1, 2, 3, 4])} />
      </label>
      {!everyDay && (
        <ChipToggle
          ariaLabel="الأيام"
          options={DAY_OPTIONS}
          selected={days}
          onChange={(selected) => onChange([...selected].sort((a, b) => a - b))}
        />
      )}
    </div>
  );
}
