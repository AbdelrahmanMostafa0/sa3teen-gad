# ADR 0001: Reminder delivery with a scanning worker and idempotent delayed jobs

- Status: accepted
- Date: 2026-10-18

## Context

Routines must fire on time even when no tab is open (Web Push), but an open
tab should still be the one to deliver — it can play a sound, show an in-page
card with Done/Snooze, and hold reminders during a focus session. Several tabs
and devices can be open at once, and the worker may be restarted or briefly
down. Every routine stores its next fire time (`nextFireAt`), recomputed by the
shared scheduling engine on every write.

## Decision

1. **One claim per fire.** A fire is identified by `(routineId, scheduledFor)`
   with a unique index on `RoutineEvent`. Tabs and the worker both claim through
   the same upsert (`recordFire`); exactly one caller gets `deduped: false` and
   delivers. Claiming also advances `nextFireAt`.

2. **Scan instead of per-routine reschedule bookkeeping.** Every 30 s a BullMQ
   job scheduler runs `scan`: routines of users with a push subscription whose
   `nextFireAt` is within the next 60 s (or overdue) get a delayed `deliver` job
   with id `deliver-<routineId>-<scheduledFor>`. Duplicate ids are ignored, so
   re-scans are no-ops. Edits, snoozes and tab deliveries simply change
   `nextFireAt`; the old job wakes up, sees the mismatch and skips as `stale`.
   The API never has to find and cancel queued jobs.

3. **Tabs first, push as fallback.** Open tabs send a presence heartbeat
   (Redis key, 90 s TTL) carrying the end of any running focus session. At fire
   time the worker (pure function `decideDelivery`):
   - skips if the routine is gone, disabled or `nextFireAt` moved (stale);
   - if a tab is present, re-checks after a 2-minute grace period — or after
     the focus session for "wait for the break" routines — and only pushes if
     the tab still hasn't claimed it;
   - logs fires it is more than 15 minutes late for as `missed` (no stale push
     after downtime);
   - otherwise claims and pushes to every subscribed device, pruning
     subscriptions the push service reports as gone (404/410).

4. **Housekeeping** runs hourly: routines without a next fire are recomputed,
   and reminders nobody answered for 2 hours are closed as missed.

## Consequences

- Correctness rests on one database invariant (the unique index) rather than
  on queue state, so a lost or duplicated job can't double-deliver.
- Job volume is bounded by due fires, not by the number of routines.
- Delivery latency is at most the delayed-job precision (~1 s in tests) as long
  as the scan interval is shorter than the lookahead window.
- The worker is stateless apart from Redis; scaling to several replicas is safe
  because job schedulers and job ids are global.
- Only users with a push subscription cost the worker anything; everyone else
  is served entirely by their open tab.
