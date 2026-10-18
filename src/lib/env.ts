import { z } from "zod";

// Shared by the web app and the reminders worker.
const baseEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().min(1).default("sa3teen-gad"),
  REDIS_URL: z.string().optional(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  // Web Push; push is disabled when the keys are missing.
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default("mailto:admin@sa3teen-gad.app"),
});

const webEnvSchema = baseEnvSchema.extend({
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: z.string().optional(),
});

export type BaseEnv = z.infer<typeof baseEnvSchema>;
export type ServerEnv = z.infer<typeof webEnvSchema>;

function parse<T extends z.ZodType>(schema: T): z.infer<T> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return parsed.data;
}

let cachedBase: BaseEnv | null = null;
let cachedWeb: ServerEnv | null = null;

/** Env shared with the worker (database, Redis, push). */
export function baseEnv(): BaseEnv {
  return (cachedBase ??= parse(baseEnvSchema));
}

// Validated lazily so `next build` doesn't fail on routes that never touch
// the server env, while any request that does gets a clear error.
export function env(): ServerEnv {
  return (cachedWeb ??= parse(webEnvSchema));
}
