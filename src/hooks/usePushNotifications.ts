"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";

export type PushState =
  | "loading"
  | "unsupported"
  /** iOS only allows push from an app added to the home screen (16.4+). */
  | "ios-install"
  /** The server has no VAPID keys; only in-tab notifications are available. */
  | "unconfigured"
  | "denied"
  | "off"
  | "on";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array) {
  if (!a || a.byteLength !== b.byteLength) return false;
  const view = new Uint8Array(a);
  return view.every((byte, i) => byte === b[i]);
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches;

/** Subscribe / unsubscribe this browser to reminder push notifications. */
export function usePushNotifications() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const keyRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    (async () => {
      const supported =
        "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
      if (!supported) {
        setState(isIos() && !isStandalone() ? "ios-install" : "unsupported");
        return;
      }

      const { data } = await axios.get<{ publicKey: string | null }>("/api/push/config");
      if (!data.publicKey) return setState("unconfigured");
      keyRef.current = urlBase64ToUint8Array(data.publicKey);
      if (Notification.permission === "denied") return setState("denied");

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (!existing) return setState("off");

      if (!sameKey(existing.options.applicationServerKey, keyRef.current)) {
        // The server rotated its keys; the old subscription can't be used.
        await existing.unsubscribe();
        return setState("off");
      }
      // Re-sync on every visit: the server may have pruned it, or the user logged in.
      await axios.post("/api/push/subscribe", existing.toJSON());
      setState("on");
    })().catch(() => setState("unsupported"));
  }, []);

  const enable = useCallback(async () => {
    if (!keyRef.current) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyRef.current,
      });
      await axios.post("/api/push/subscribe", subscription.toJSON());
      setState("on");
    } catch {
      setState("off");
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await axios.delete("/api/push/subscribe", { data: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, enable, disable };
}
