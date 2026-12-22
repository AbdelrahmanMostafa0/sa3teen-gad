/** Where the running timer is shared between tabs and visits. */
export const TIMER_KEY = "sa3teen-timer";

/** localStorage that never throws (private mode, full disk, blocked storage). */
export const readStored = <T>(key: string): T | null => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export const writeStored = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The app still works for this visit; it just won't be remembered.
  }
};

const FIRED_KEY = "sa3teen-fired";

/**
 * True only for the first caller across all open tabs, so a reminder isn't
 * played once per tab. Remembers the latest 40 reminders.
 */
export const claimOnce = (id: string) => {
  const fired = readStored<string[]>(FIRED_KEY) ?? [];
  if (fired.includes(id)) return false;
  writeStored(FIRED_KEY, [...fired, id].slice(-40));
  return true;
};
