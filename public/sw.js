const CACHE_NAME = "sa3teen-gad-v2";
const STATIC_ASSETS = [
  "/",
  "/favicon.ico",
  "/logo.png",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
];

// Install event - cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }),
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
    }),
  );
  self.clients.claim();
});

// Fetch event - network first, fallback to cache
self.addEventListener("fetch", (event) => {
  // Skip non-GET requests and API calls
  if (event.request.method !== "GET") return;
  if (event.request.url.includes("/api/")) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Clone the response before caching
        const responseClone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseClone);
        });
        return response;
      })
      .catch(() => {
        // Fallback to cache if network fails
        return caches.match(event.request);
      }),
  );
});

// ---- Web Push: routine reminders sent by the reminders worker ----

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const {
    title = "ساعتين جد",
    body = "",
    tag,
    icon = "/icons/icon-192x192.png",
    data = {},
    actions,
  } = payload;

  const options = {
    body,
    tag,
    icon,
    badge: "/icons/icon-192x192.png",
    data,
    dir: "rtl",
    lang: "ar",
    renotify: Boolean(tag),
  };
  if (actions && data.eventId) {
    options.actions = [
      { action: "done", title: "تمام ✓" },
      { action: "snooze", title: "بعد 10 دقايق" },
    ];
  }

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  const { routineId, eventId, url = "/" } = event.notification.data || {};
  event.notification.close();

  // Answer straight from the notification without opening the app.
  if ((event.action === "done" || event.action === "snooze") && routineId && eventId) {
    const body =
      event.action === "done" ? { status: "done" } : { status: "snoozed", snoozeMinutes: 10 };
    event.waitUntil(
      fetch(`/api/routines/${routineId}/events/${eventId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }).catch(() => {}),
    );
    return;
  }

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (existing) return existing.focus();
      return self.clients.openWindow(url);
    })(),
  );
});
