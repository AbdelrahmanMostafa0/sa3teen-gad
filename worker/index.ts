/**
 * Reminders worker: delivers routine reminders as Web Push notifications so
 * they arrive even when no tab is open.
 *
 *   scan (every 30s)      due routines -> delayed "deliver" jobs (idempotent ids)
 *   deliver (at fire time) claim the fire (shared dedupe with tabs) -> push
 *   maintenance (hourly)  reschedule stuck routines, close unanswered reminders
 */
import { timingSafeEqual } from "node:crypto";
import type { Server } from "node:http";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { Queue, Worker } from "bullmq";
import express, { type RequestHandler } from "express";
import IORedis from "ioredis";
import mongoose from "mongoose";
import { z } from "zod";
import connect from "@/lib/db";
import { logger } from "@/lib/logger";
import { readPresence } from "@/lib/presence";
import { pushConfigured, sendPushToUser } from "@/lib/push";
import {
  deliverReminder,
  runMaintenance,
  scanDueRoutines,
  type DeliverJob,
  type ProcessorDeps,
} from "@/lib/reminders/processors";

const QUEUE_NAME = "reminders";

const workerEnv = z
  .object({
    REDIS_URL: z.string().min(1, "REDIS_URL is required for the worker"),
    PORT: z.coerce.number().int().default(8080),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).default(10),
    BULL_BOARD_USER: z.string().default("admin"),
    BULL_BOARD_PASSWORD: z.string().optional(),
  })
  .parse(process.env);

function basicAuth(user: string, password: string): RequestHandler {
  const expected = Buffer.from(`Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`);
  return (req, res, next) => {
    const given = Buffer.from(req.headers.authorization ?? "");
    if (given.length === expected.length && timingSafeEqual(given, expected)) return next();
    res.set("WWW-Authenticate", 'Basic realm="queues"').status(401).send("Unauthorized");
  };
}

async function main() {
  await connect();
  const pushEnabled = pushConfigured();
  if (!pushEnabled) {
    logger.warn("VAPID keys are not set: push is disabled, only maintenance jobs will run");
  }

  // BullMQ requires maxRetriesPerRequest: null for its blocking connections.
  const connection = new IORedis(workerEnv.REDIS_URL, { maxRetriesPerRequest: null });

  const queue = new Queue(QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 5_000 },
      // Keeping completed ids for an hour makes re-scans of the same fire no-ops.
      removeOnComplete: { age: 60 * 60 },
      // Failed jobs stay inspectable in the dashboard for a week.
      removeOnFail: { age: 7 * 24 * 60 * 60 },
    },
  });

  const deps: ProcessorDeps = {
    pushEnabled,
    async enqueueDeliver(job: DeliverJob, at: number, jobId: string) {
      await queue.add("deliver", job, { jobId, delay: Math.max(0, at - Date.now()) });
    },
    getPresence: (authId) => readPresence(connection, authId),
    sendPush: sendPushToUser,
    now: () => Date.now(),
  };

  await queue.upsertJobScheduler("scan", { every: 30_000 }, { name: "scan" });
  await queue.upsertJobScheduler("maintenance", { every: 60 * 60_000 }, { name: "maintenance" });

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      switch (job.name) {
        case "scan":
          return { scheduled: await scanDueRoutines(deps) };
        case "deliver":
          return { outcome: await deliverReminder(deps, job.data as DeliverJob) };
        case "maintenance":
          return runMaintenance(deps);
        default:
          throw new Error(`Unknown job "${job.name}"`);
      }
    },
    { connection, concurrency: workerEnv.WORKER_CONCURRENCY },
  );

  worker.on("completed", (job, result) => {
    if (job.name === "deliver") logger.info({ jobId: job.id, ...result }, "deliver job done");
  });
  worker.on("failed", (job, err) =>
    logger.error({ err, jobId: job?.id, attempts: job?.attemptsMade }, "job failed"),
  );

  const app = express();
  app.get("/healthz", (_req, res) => {
    const healthy = mongoose.connection.readyState === 1 && connection.status === "ready";
    res.status(healthy ? 200 : 503).json({
      ok: healthy,
      mongo: mongoose.connection.readyState,
      redis: connection.status,
    });
  });

  if (workerEnv.BULL_BOARD_PASSWORD) {
    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath("/admin/queues");
    createBullBoard({ queues: [new BullMQAdapter(queue)], serverAdapter });
    app.use(
      "/admin/queues",
      basicAuth(workerEnv.BULL_BOARD_USER, workerEnv.BULL_BOARD_PASSWORD),
      serverAdapter.getRouter(),
    );
  }

  const server: Server = app.listen(workerEnv.PORT, () =>
    logger.info(
      { port: workerEnv.PORT, dashboard: !!workerEnv.BULL_BOARD_PASSWORD },
      "reminders worker started",
    ),
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "shutting down");
    server.close();
    // Lets in-flight jobs finish; delayed jobs stay in Redis for the next run.
    await worker.close();
    await queue.close();
    await connection.quit();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((err) => {
  logger.fatal({ err }, "worker failed to start");
  process.exit(1);
});
