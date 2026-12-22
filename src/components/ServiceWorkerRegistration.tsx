"use client";

import { useEffect } from "react";

export default function ServiceWorkerRegistration() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch((error) => {
      console.warn("Service worker not registered:", error);
    });
  }, []);
  return null;
}
