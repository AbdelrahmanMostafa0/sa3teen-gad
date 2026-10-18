"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, CheckCircle2, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";

/** In-tab system notifications, for when the server has push turned off. */
function InTabNotificationPrompt() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("granted");

  useEffect(() => {
    setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  if (permission !== "default") return null;
  return (
    <Banner icon={<BellRing className="w-5 h-5 text-primary shrink-0" />}>
      <p className="flex-1 text-sm">فعّل إشعارات الجهاز عشان التذكير يوصلك حتى لو التاب مش قدامك.</p>
      <Button size="sm" onClick={async () => setPermission(await Notification.requestPermission())}>
        فعّل الإشعارات
      </Button>
    </Banner>
  );
}

function Banner({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      {icon}
      {children}
    </div>
  );
}

export default function PushNotificationsCard() {
  const { state, busy, enable, disable } = usePushNotifications();

  switch (state) {
    case "loading":
    case "unsupported":
      return null;

    case "unconfigured":
      return <InTabNotificationPrompt />;

    case "ios-install":
      return (
        <Banner icon={<Share className="w-5 h-5 text-primary shrink-0" />}>
          <p className="flex-1 text-sm">
            على الآيفون، الإشعارات بتشتغل بس لو ضفت الموقع للشاشة الرئيسية: اضغط مشاركة ثم
            &quot;إضافة إلى الشاشة الرئيسية&quot;، وافتحه من هناك.
          </p>
        </Banner>
      );

    case "denied":
      return (
        <Banner icon={<BellOff className="w-5 h-5 text-muted-foreground shrink-0" />}>
          <p className="flex-1 text-sm text-muted-foreground">
            الإشعارات مقفولة من إعدادات المتصفح للموقع ده. افتحها من علامة القفل جنب العنوان لو
            عايز التذكيرات توصلك والموقع مقفول.
          </p>
        </Banner>
      );

    case "off":
      return (
        <Banner icon={<BellRing className="w-5 h-5 text-primary shrink-0" />}>
          <p className="flex-1 text-sm">
            خلي التذكيرات توصلك حتى لو الموقع مقفول، زي أي تطبيق على موبايلك أو اللابتوب.
          </p>
          <Button size="sm" onClick={enable} disabled={busy}>
            فعّل الإشعارات
          </Button>
        </Banner>
      );

    case "on":
      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="w-4 h-4 text-green-600" />
          <span className="flex-1">الإشعارات شغالة على الجهاز ده، حتى والموقع مقفول.</span>
          <Button size="sm" variant="ghost" onClick={disable} disabled={busy}>
            إيقاف
          </Button>
        </div>
      );
  }
}
