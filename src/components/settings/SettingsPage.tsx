"use client";

import { ReactNode, useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import settingsArt from "@/assets/art/settings.webp";
import { Sheet, SplitPage, TitlePoster } from "@/components/Poster";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import useSettings from "@/hooks/useSettings";
import {
  askForNotifications,
  notificationPermission,
  watchNotificationPermission,
} from "@/lib/notify";
import { formatTime12, PRAYER_LABELS } from "@/lib/prayer";
import { RootState } from "@/store/store";
import { PrayerName } from "@/types/user";
import CharacterSection from "./CharacterSection";
import LocationField from "./LocationField";
import ProfileSection from "./ProfileSection";

const PRAYERS: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

export const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section>
    <h2 className="border-b-[1.5px] pb-1 text-3xl">{title}</h2>
    <div className="divide-y divide-hairline [&>*]:border-hairline">
      {children}
    </div>
  </section>
);

export const Row = ({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) => (
  <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
    <div className="min-w-0 max-w-[26rem] flex-1 basis-24">
      <label htmlFor={htmlFor} className="font-semibold">
        {label}
      </label>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
    {children}
  </div>
);

const NOTIFICATION_HINTS: Record<
  ReturnType<typeof notificationPermission>,
  string
> = {
  default: "عشان التذكير يوصلك وانت في تاب تانية",
  granted: "التذكير هيوصلك حتى وانت في تاب تانية",
  // Once blocked, a page can't open the browser's question again.
  denied:
    "المتصفح قافلها. دوس على العلامة اللي جنب عنوان الموقع فوق، واسمح بالإشعارات",
  unsupported:
    "المتصفح ده مش بيدعمها. لو على آيفون، ضيف الموقع للشاشة الرئيسية وافتحه منها",
};

const NotificationRow = () => {
  const permission = useSyncExternalStore(
    watchNotificationPermission,
    notificationPermission,
    () => "default" as const,
  );
  return (
    <Row label="إشعارات المتصفح" hint={NOTIFICATION_HINTS[permission]}>
      {permission === "default" && (
        <Button onClick={() => void askForNotifications()}>شغّلها</Button>
      )}
      {permission === "granted" && <p className="font-semibold">شغالة</p>}
      {permission === "denied" && (
        <p className="font-semibold text-destructive">مقفولة</p>
      )}
    </Row>
  );
};

const SettingsPage = () => {
  const { settings, save } = useSettings();
  const user = useSelector((state: RootState) => state.User.user);
  const times = useSelector((state: RootState) => state.Prayers.times);
  const { timers, waterReminder, prayerReminder, ui } = settings;

  const switchReminder = (enabled: boolean, apply: () => void) => {
    if (enabled) void askForNotifications();
    apply();
  };

  return (
    <SplitPage>
      <TitlePoster
        room="settings"
        title="الإعدادات"
        text="الأهم من الشغل تظبيط الشغل"
        art={settingsArt}
        artClassName="h-[42%] sm:h-[70%] lg:h-[46%]"
      />
      <Sheet wide>
        <div className="space-y-10">

      {user && <ProfileSection key={user.fullName} user={user} />}

      <Section title="المؤقت">
        <Row label="تركيز" htmlFor="focus">
          <Stepper
            id="focus"
            label="مدة التركيز"
            min={1}
            max={120}
            value={timers.focusDurationTime}
            onChange={(value) => save({ timers: { focusDurationTime: value } })}
          />
        </Row>
        <Row label="بريك قصير" htmlFor="short">
          <Stepper
            id="short"
            label="مدة البريك القصير"
            min={1}
            max={60}
            value={timers.shortBreakDuration}
            onChange={(value) => save({ timers: { shortBreakDuration: value } })}
          />
        </Row>
        <Row label="بريك طويل" htmlFor="long" hint="بعد كل 4 جلسات تركيز">
          <Stepper
            id="long"
            label="مدة البريك الطويل"
            min={1}
            max={120}
            value={timers.longBreakDuration}
            onChange={(value) => save({ timers: { longBreakDuration: value } })}
          />
        </Row>
      </Section>

      <CharacterSection />

      <Section title="الإشعارات">
        <NotificationRow />
      </Section>

      <Section title="شرب المية">
        <Row label="فكّرني أشرب" htmlFor="water">
          <Switch
            id="water"
            checked={waterReminder.enabled}
            onCheckedChange={(enabled) =>
              switchReminder(enabled, () => save({ waterReminder: { enabled } }))
            }
          />
        </Row>
        {waterReminder.enabled && (
          <Row label="كل" htmlFor="water-interval">
            <Stepper
              id="water-interval"
              label="وقت تذكير المية"
              min={5}
              max={180}
              value={waterReminder.interval}
              onChange={(interval) => save({ waterReminder: { interval } })}
            />
          </Row>
        )}
      </Section>

      <Section title="الصلاة">
        <LocationField
          location={settings.location}
          onChange={(location) => save({ location })}
        />
        <Row label="فكّرني بالصلاة" htmlFor="prayer">
          <Switch
            id="prayer"
            checked={prayerReminder.enabled}
            onCheckedChange={(enabled) =>
              switchReminder(enabled, () => save({ prayerReminder: { enabled } }))
            }
          />
        </Row>
        {prayerReminder.enabled && (
          <>
            <Row label="فكّرني قبلها بـ" htmlFor="prayer-early">
              <Stepper
                id="prayer-early"
                label="وقت التذكير المسبق"
                min={1}
                max={60}
                value={prayerReminder.preReminderMinutes}
                onChange={(preReminderMinutes) =>
                  save({ prayerReminder: { preReminderMinutes } })
                }
              />
            </Row>
            <table className="w-full">
              <thead>
                <tr className="border-b border-hairline">
                  <th scope="col" className="py-3 text-start font-semibold">
                    كل الصلوات
                  </th>
                  {(
                    [
                      ["preReminderEnabled", "قبلها"],
                      ["atTimeReminderEnabled", "في وقتها"],
                    ] as const
                  ).map(([field, label]) => (
                    <th key={field} scope="col" className="w-24 py-3 font-normal">
                      <span className="mb-1.5 block text-sm text-muted-foreground">
                        {label}
                      </span>
                      <Switch
                        aria-label={`${label}، كل الصلوات`}
                        checked={prayerReminder[field]}
                        onCheckedChange={(on) =>
                          save({ prayerReminder: { [field]: on } })
                        }
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PRAYERS.map((name) => {
                  const time = times.find((prayer) => prayer.name === name)?.time;
                  return (
                    <tr key={name}>
                      <th scope="row" className="py-2.5 text-start font-semibold">
                        {PRAYER_LABELS[name]}
                        {time && (
                          <span className="ms-2 text-sm font-normal text-muted-foreground">
                            {formatTime12(time)}
                          </span>
                        )}
                      </th>
                      {(["pre", "atTime"] as const).map((field) => (
                        <td key={field} className="py-2.5 text-center">
                          <Switch
                            aria-label={`${PRAYER_LABELS[name]} ${field === "pre" ? "قبلها" : "في وقتها"}`}
                            checked={prayerReminder.perPrayer[name][field]}
                            disabled={
                              field === "pre"
                                ? !prayerReminder.preReminderEnabled
                                : !prayerReminder.atTimeReminderEnabled
                            }
                            onCheckedChange={(on) =>
                              save({
                                prayerReminder: {
                                  perPrayer: { [name]: { [field]: on } },
                                },
                              })
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
        <div className="hidden py-3 lg:block">
          <p className="mb-2 font-semibold">مكان المواقيت في الصفحة الرئيسية</p>
          <Segmented
            label="مكان مواقيت الصلاة"
            value={ui.prayerTimesPosition}
            options={[
              { value: "right", label: "يمين" },
              { value: "top", label: "فوق" },
              { value: "left", label: "شمال" },
            ]}
            onChange={(prayerTimesPosition) =>
              save({ ui: { prayerTimesPosition } })
            }
          />
        </div>
      </Section>
        </div>
      </Sheet>
    </SplitPage>
  );
};

export default SettingsPage;
