import type Redis from "ioredis";
import type { AuthId } from "./auth-context";

/** How long a heartbeat counts as "a tab is open". Tabs ping every 30s. */
export const PRESENCE_TTL_SECONDS = 90;

export interface Presence {
  /** When the running focus session ends, if one is running. */
  focusEndsAt: number | null;
}

export function presenceKey(authId: AuthId): string {
  return "userId" in authId ? `presence:u:${authId.userId}` : `presence:g:${authId.guestId}`;
}

export async function writePresence(redis: Redis, authId: AuthId, presence: Presence) {
  await redis.set(presenceKey(authId), JSON.stringify(presence), "EX", PRESENCE_TTL_SECONDS);
}

export async function clearPresence(redis: Redis, authId: AuthId) {
  await redis.del(presenceKey(authId));
}

export async function readPresence(redis: Redis, authId: AuthId): Promise<Presence | null> {
  const raw = await redis.get(presenceKey(authId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Presence;
  } catch {
    return null;
  }
}
