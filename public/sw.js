const CACHE = "sa3teen-gad-v2";
const OFFLINE_PAGE = "/";
const ASSETS = /^\/(_next\/static|sound|icons)\/|\.(png|svg|ico)$/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE_PAGE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name !== CACHE).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const save = async (request, response) => {
  if (response.ok && response.status === 200) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
};

// Network first, so a new release is never hidden by an old copy.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => save(request, response))
        .catch(
          async () =>
            (await caches.match(request)) ||
            (await caches.match(OFFLINE_PAGE)) ||
            Response.error(),
        ),
    );
  } else if (ASSETS.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => save(request, response))
        .catch(async () => (await caches.match(request)) || Response.error()),
    );
  }
});

// Clicking a reminder brings the app forward instead of doing nothing.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) =>
        windows.length > 0 ? windows[0].focus() : self.clients.openWindow("/"),
      ),
  );
});
