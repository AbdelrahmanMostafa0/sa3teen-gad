"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { BriefcaseBusiness, MoonStar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import ChipToggle from "@/components/routines/ChipToggle";
import { WEEKDAY_LABELS_AR } from "@/shared/routines/describe";
import { ALL_DAYS } from "@/shared/schedule/types";
import type { AppDispatch, RootState } from "@/store/store";
import { fetchRoutines } from "@/store/features/routinesSlice";
import type { SettingsType } from "@/types/user";

type ScheduleSettings = Pick<SettingsType, "workSchedule" | "quietHours" | "timezone">;

interface WorkScheduleSectionProps {
  onUpdate: (data: ScheduleSettings) => Promise<void>;
  loading?: boolean;
}

const DAY_OPTIONS = ALL_DAYS.map((d) => ({ value: d, label: WEEKDAY_LABELS_AR[d] }));

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function WorkScheduleSection({ onUpdate, loading }: WorkScheduleSectionProps) {
  const dispatch = useDispatch<AppDispatch>();
  const saved = useSelector((state: RootState) => state.Settings);
  const [draft, setDraft] = useState<ScheduleSettings>({
    workSchedule: saved.workSchedule,
    quietHours: saved.quietHours,
    timezone: saved.timezone,
  });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft({
      workSchedule: saved.workSchedule,
      quietHours: saved.quietHours,
      timezone: saved.timezone,
    });
    setDirty(false);
  }, [saved.workSchedule, saved.quietHours, saved.timezone]);

  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [browserZone()];
    }
  }, []);

  const update = (changes: Partial<ScheduleSettings>) => {
    setDraft((d) => ({ ...d, ...changes }));
    setDirty(true);
  };
  const work = draft.workSchedule;
  const quiet = draft.quietHours;
  const timezone = draft.timezone ?? browserZone();

  const save = async () => {
    await onUpdate({ ...draft, timezone });
    // Reminder times are recomputed on the server; pull the new ones.
    dispatch(fetchRoutines());
    setDirty(false);
  };

  return (
    <Card className="border-border/40 shadow-sm backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <BriefcaseBusiness className="w-5 h-5 text-primary" />
          يوم الشغل
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          التذكيرات اللي &quot;وقت الشغل بس&quot; بتمشي على المواعيد دي. التذكيرات نفسها من{" "}
          <Link href="/routines" className="underline underline-offset-4">
            روتيني
          </Link>
          .
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <label className="flex items-center justify-between">
            <span className="font-bold">عندي ساعات شغل ثابتة</span>
            <Switch
              checked={work.enabled}
              onCheckedChange={(enabled) => update({ workSchedule: { ...work, enabled } })}
              disabled={loading}
            />
          </label>
          {work.enabled && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Label htmlFor="work-start">من</Label>
                <Input
                  id="work-start"
                  type="time"
                  className="w-36"
                  value={work.start}
                  onChange={(e) => update({ workSchedule: { ...work, start: e.target.value } })}
                />
                <Label htmlFor="work-end">لحد</Label>
                <Input
                  id="work-end"
                  type="time"
                  className="w-36"
                  value={work.end}
                  onChange={(e) => update({ workSchedule: { ...work, end: e.target.value } })}
                />
              </div>
              {work.end <= work.start && (
                <p className="text-xs text-muted-foreground">
                  الشغل بيعدّي نص الليل، هنعتبره شيفت ليلي.
                </p>
              )}
              <ChipToggle
                ariaLabel="أيام الشغل"
                options={DAY_OPTIONS}
                selected={work.days}
                onChange={(days) =>
                  update({ workSchedule: { ...work, days: [...days].sort((a, b) => a - b) } })
                }
              />
            </>
          )}
        </div>

        <div className="space-y-4 border-t pt-6">
          <label className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold">
              <MoonStar className="w-4 h-4" />
              ساعات الهدوء
            </span>
            <Switch
              checked={quiet.enabled}
              onCheckedChange={(enabled) => update({ quietHours: { ...quiet, enabled } })}
              disabled={loading}
            />
          </label>
          {quiet.enabled && (
            <div className="flex flex-wrap items-center gap-3">
              <Label htmlFor="quiet-start">من</Label>
              <Input
                id="quiet-start"
                type="time"
                className="w-36"
                value={quiet.start}
                onChange={(e) => update({ quietHours: { ...quiet, start: e.target.value } })}
              />
              <Label htmlFor="quiet-end">لحد</Label>
              <Input
                id="quiet-end"
                type="time"
                className="w-36"
                value={quiet.end}
                onChange={(e) => update({ quietHours: { ...quiet, end: e.target.value } })}
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            مفيش تذكيرات في الوقت ده، إلا اللي مفعّل فيها &quot;حتى في ساعات الهدوء&quot; زي الفجر.
          </p>
        </div>

        <div className="space-y-2 border-t pt-6">
          <Label htmlFor="timezone" className="font-bold">
            المنطقة الزمنية
          </Label>
          <div className="flex flex-wrap gap-2">
            <select
              id="timezone"
              dir="ltr"
              className="h-10 min-w-56 rounded-md border bg-background px-3 text-sm"
              value={timezone}
              onChange={(e) => update({ timezone: e.target.value })}
            >
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
            {timezone !== browserZone() && (
              <Button variant="outline" size="sm" onClick={() => update({ timezone: browserZone() })}>
                استخدم منطقة الجهاز ({browserZone()})
              </Button>
            )}
          </div>
        </div>

        {dirty && (
          <div className="flex gap-2 pt-2">
            <Button onClick={save} disabled={loading} className="flex-1">
              {loading ? "جاري الحفظ..." : "حفظ التغييرات"}
            </Button>
            <Button
              variant="outline"
              disabled={loading}
              onClick={() => {
                setDraft({
                  workSchedule: saved.workSchedule,
                  quietHours: saved.quietHours,
                  timezone: saved.timezone,
                });
                setDirty(false);
              }}
            >
              إلغاء
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
