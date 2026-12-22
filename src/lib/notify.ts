export const notificationPermission = () =>
  typeof Notification === "undefined" ? "unsupported" : Notification.permission;

const watchers = new Set<() => void>();

/** Runs the callback when the user answers the prompt or changes it in the browser. */
export const watchNotificationPermission = (onChange: () => void) => {
  const stop = new AbortController();
  watchers.add(onChange);
  navigator.permissions
    ?.query({ name: "notifications" })
    .then((status) =>
      status.addEventListener("change", onChange, { signal: stop.signal }),
    )
    .catch(() => {});
  return () => {
    watchers.delete(onChange);
    stop.abort();
  };
};

/** Call from a click: browsers ignore or punish prompts on page load. */
export const askForNotifications = async () => {
  if (notificationPermission() !== "default") return notificationPermission();
  try {
    return await Notification.requestPermission();
  } catch {
    return notificationPermission();
  } finally {
    watchers.forEach((onChange) => onChange());
  }
};

/**
 * Shows a system notification if the user allowed them. Goes through the
 * service worker because Android Chrome throws on `new Notification()`.
 */
export const notify = async (
  title: string,
  options: { body: string; tag: string; icon?: string },
) => {
  if (notificationPermission() !== "granted") return;
  const settings = { icon: "/icons/icon-192x192.png", dir: "rtl" as const, ...options };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, settings);
    else new Notification(title, settings);
  } catch (error) {
    console.warn("Could not show notification:", error);
  }
};
