import pino from "pino";

// Structured JSON logs in production (picked up by Vercel/Railway log
// drains); human-readable output in development.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: process.env.SERVICE_NAME ?? "web" },
  redact: {
    paths: ["password", "*.password", "token", "*.token", "req.headers.cookie"],
    censor: "[redacted]",
  },
  ...(process.env.NODE_ENV === "development" && {
    transport: { target: "pino-pretty", options: { colorize: true } },
  }),
});
