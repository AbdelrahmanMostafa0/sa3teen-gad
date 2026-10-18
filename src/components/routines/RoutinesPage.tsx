"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { BellRing, Plus, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeSchedule } from "@/shared/routines/describe";
import { ROUTINE_PRESETS, routineFromPreset, type RoutinePreset } from "@/shared/routines/presets";
import type { AppDispatch, RootState } from "@/store/store";
import { createRoutine, fetchRoutines } from "@/store/features/routinesSlice";
import type { RoutineDTO } from "@/types/routines";
import RoutineCard from "./RoutineCard";
import RoutineFormDialog, { type RoutineDraft } from "./RoutineFormDialog";

function NotificationPrompt() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("granted");

  useEffect(() => {
    setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  if (permission !== "default") return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <BellRing className="w-5 h-5 text-primary shrink-0" />
      <p className="flex-1 text-sm">
        فعّل إشعارات الجهاز عشان التذكير يوصلك حتى لو التاب مش قدامك.
      </p>
      <Button
        size="sm"
        onClick={async () => setPermission(await Notification.requestPermission())}
      >
        فعّل الإشعارات
      </Button>
    </div>
  );
}

export default function RoutinesPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { items, today, status } = useSelector((state: RootState) => state.Routines);
  const [now, setNow] = useState(() => new Date());
  const [editing, setEditing] = useState<RoutineDTO | null>(null);
  const [draft, setDraft] = useState<RoutineDraft | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  // Keep the "next reminder in…" labels current.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const availablePresets = useMemo(() => {
    const used = new Set(items.map((r) => r.presetKey));
    return ROUTINE_PRESETS.filter((p) => !used.has(p.key));
  }, [items]);

  const openNew = (initial: RoutineDraft | null = null) => {
    setEditing(null);
    setDraft(initial);
    setFormOpen(true);
  };

  const addPreset = async (preset: RoutinePreset) => {
    setAdding(preset.key);
    try {
      await dispatch(createRoutine(routineFromPreset(preset))).unwrap();
    } finally {
      setAdding(null);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4 min-h-screen space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">روتيني</h1>
          <p className="text-muted-foreground max-w-xl">
            تذكيرات بتمشي معاك طول يوم الشغل: مياه، راحة لعينك، حركة، وصلاتك في وقتها.
            كل حاجة تقدر تظبطها على مزاجك.
          </p>
        </div>
        <Button onClick={() => openNew()}>
          <Plus />
          روتين جديد
        </Button>
      </header>

      <NotificationPrompt />

      <section aria-label="الروتين بتاعك" className="space-y-3">
        {status === "loading" && items.length === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-40 rounded-2xl bg-muted/60 animate-pulse" />
            ))}
          </div>
        ) : status === "error" && items.length === 0 ? (
          <div className="rounded-2xl border p-6 text-center space-y-3">
            <p>معرفناش نجيب الروتين بتاعك.</p>
            <Button variant="outline" onClick={() => dispatch(fetchRoutines())}>
              جرب تاني
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
            لسه مفيش روتين. ابدأ بفكرة من تحت أو اعمل واحد من الأول.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((routine) => (
              <RoutineCard
                key={routine.id}
                routine={routine}
                progress={today?.byRoutine[routine.id]}
                now={now}
                onEdit={(r) => {
                  setEditing(r);
                  setFormOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </section>

      {availablePresets.length > 0 && (
        <section aria-labelledby="presets-heading" className="space-y-3">
          <h2 id="presets-heading" className="text-lg font-bold">
            أفكار تضيفها
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {availablePresets.map((preset) => (
              <div
                key={preset.key}
                className="flex flex-col rounded-2xl border border-border/60 bg-card/60 p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="text-2xl" aria-hidden>
                    {preset.routine.icon}
                  </span>
                  <h3 className="font-bold">{preset.title.ar}</h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground flex-1">
                  {preset.description.ar}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {describeSchedule(preset.routine.schedule)}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => addPreset(preset)}
                    disabled={adding === preset.key}
                  >
                    <Plus />
                    أضف
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openNew(routineFromPreset(preset))}
                  >
                    ظبّطه الأول
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-sm text-muted-foreground flex items-center gap-2">
        <Settings2 className="w-4 h-4" />
        ساعات الشغل وساعات الهدوء بتتظبط من
        <Link href="/settings" className="underline underline-offset-4 hover:text-foreground">
          الإعدادات
        </Link>
      </p>

      <RoutineFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        routine={editing}
        draft={draft}
      />
    </div>
  );
}
