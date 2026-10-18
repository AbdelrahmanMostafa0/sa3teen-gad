import type { AuthId } from "@/lib/auth-context";
import {
  authIdOf,
  loadScheduleContext,
  recordFire,
} from "@/lib/handlers/routines/routines.service";
import { logger } from "@/lib/logger";
import PushSubscription from "@/lib/models/pushSubscription";
import Routine from "@/lib/models/routine";
import RoutineEvent from "@/lib/models/routineEvent";
import type { Presence } from "@/lib/presence";
import type { PushPayload, SendResult } from "@/lib/push";
import { routineNextFire } from "@/shared/routines/next";
import { routineSubtitle } from "@/shared/routines/subtitle";
import { decideDelivery, type DeliveryDecision } from "./decide";

export interface DeliverJob {
  routineId: string;
  /** Epoch ms of the fire this job delivers. */
  scheduledFor: number;
  recheck: number;
  deferred: boolean;
}

export interface ProcessorDeps {
  /** False when VAPID keys aren't configured: nothing to deliver with. */
  pushEnabled: boolean;
  /** Schedules a deliver job at `at` (epoch ms); duplicate ids are ignored. */
  enqueueDeliver(job: DeliverJob, at: number, jobId: string): Promise<void>;
  getPresence(authId: AuthId): Promise<Presence | null>;
  sendPush(authId: AuthId, payload: PushPayload): Promise<SendResult>;
  now(): number;
}

/** How far ahead the scanner schedules jobs; it runs every 30s. */
export const SCAN_LOOKAHEAD_MS = 60_000;
/** Unanswered reminders older than this are closed as missed. */
export const PENDING_EXPIRY_MS = 2 * 60 * 60_000;

/** One id per fire (and per re-check) so re-scans can't schedule duplicates. */
export function deliverJobId(job: Pick<DeliverJob, "routineId" | "scheduledFor" | "recheck">) {
  return `deliver-${job.routineId}-${job.scheduledFor}${job.recheck ? `-r${job.recheck}` : ""}`;
}

/** Users with at least one push subscription; nobody else needs the worker. */
async function subscribedOwners() {
  const [userIds, guestIds] = await Promise.all([
    PushSubscription.distinct("userId", { userId: { $ne: null } }),
    PushSubscription.distinct("guestId", { guestId: { $ne: null } }),
  ]);
  const or: Record<string, unknown>[] = [];
  if (userIds.length) or.push({ userId: { $in: userIds } });
  if (guestIds.length) or.push({ guestId: { $in: guestIds } });
  return or;
}

/**
 * Finds routines due within the lookahead window (including overdue ones,
 * e.g. after downtime) and schedules a delayed deliver job for each fire.
 */
export async function scanDueRoutines(deps: ProcessorDeps): Promise<number> {
  // Without push, leave every reminder to the open tabs.
  if (!deps.pushEnabled) return 0;
  const owners = await subscribedOwners();
  if (!owners.length) return 0;

  const now = deps.now();
  const due = await Routine.find({
    enabled: true,
    nextFireAt: { $ne: null, $lte: new Date(now + SCAN_LOOKAHEAD_MS) },
    $or: owners,
  })
    .select("_id nextFireAt")
    .lean();

  await Promise.all(
    due.map((r) => {
      const job: DeliverJob = {
        routineId: String(r._id),
        scheduledFor: r.nextFireAt!.getTime(),
        recheck: 0,
        deferred: false,
      };
      return deps.enqueueDeliver(job, job.scheduledFor, deliverJobId(job));
    }),
  );
  return due.length;
}

/** Runs at a reminder's fire time: push it, wait for an open tab, or log it missed. */
export async function deliverReminder(
  deps: ProcessorDeps,
  job: DeliverJob,
): Promise<DeliveryDecision["type"] | "deduped"> {
  const routine = await Routine.findById(job.routineId);
  const authId = routine ? authIdOf(routine) : null;
  const presence = authId ? await deps.getPresence(authId) : null;
  const now = deps.now();

  const decision = decideDelivery({
    routine,
    scheduledFor: job.scheduledFor,
    now,
    presence,
    recheck: job.recheck,
    deferred: job.deferred,
  });

  if (decision.type === "skip") return decision.type;

  if (decision.type === "recheck") {
    const next: DeliverJob = { ...job, recheck: job.recheck + 1, deferred: decision.deferred };
    await deps.enqueueDeliver(next, decision.at, deliverJobId(next));
    return decision.type;
  }

  const { ctx } = await loadScheduleContext(authId!);
  const status = decision.type === "missed" ? "missed" : "pending";
  const { deduped, event } = await recordFire(
    routine!,
    new Date(job.scheduledFor),
    status,
    ctx,
    new Date(now),
  );
  if (deduped) return "deduped";
  if (status === "missed") return decision.type;

  const result = await deps.sendPush(authId!, {
    title: `${routine!.icon} ${routine!.title}`,
    body: routineSubtitle(routine!),
    tag: `routine-${routine!._id}`,
    icon: "/icons/icon-192x192.png",
    data: { routineId: String(routine!._id), eventId: event ? String(event._id) : null, url: "/routines" },
    actions: true,
  });
  logger.info({ routineId: job.routineId, ...result }, "reminder pushed");
  return decision.type;
}

/**
 * Hourly housekeeping:
 * - routines with no next fire (prayer times weren't resolvable, or nothing
 *   within the horizon) get recomputed so they rejoin the schedule;
 * - reminders nobody answered are closed as missed for the stats.
 */
export async function runMaintenance(deps: ProcessorDeps) {
  const now = new Date(deps.now());
  let refreshed = 0;

  const owners = await subscribedOwners();
  if (owners.length) {
    const stuck = await Routine.find({ enabled: true, nextFireAt: null, $or: owners });
    const byOwner = new Map<string, typeof stuck>();
    for (const r of stuck) {
      const key = r.userId ? `u:${r.userId}` : `g:${r.guestId}`;
      byOwner.set(key, [...(byOwner.get(key) ?? []), r]);
    }
    for (const routines of byOwner.values()) {
      const { ctx } = await loadScheduleContext(authIdOf(routines[0]));
      for (const r of routines) {
        const next = routineNextFire(r, ctx, now);
        if (next) {
          r.nextFireAt = next;
          await r.save();
          refreshed++;
        }
      }
    }
  }

  const expired = await RoutineEvent.updateMany(
    { status: "pending", firedAt: { $lt: new Date(now.getTime() - PENDING_EXPIRY_MS) } },
    { $set: { status: "missed" } },
  );
  return { refreshed, expired: expired.modifiedCount };
}
