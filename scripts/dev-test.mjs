// Runs the app against a throwaway local MongoDB, never the one in .env.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { MongoMemoryServer } from "mongodb-memory-server";

const mongo = await MongoMemoryServer.create({
  // The first start on a busy machine can take longer than the default 10s.
  instance: { launchTimeout: 90_000 },
});
const uri = mongo.getUri();
const { hostname } = new URL(uri);
if (!["127.0.0.1", "localhost"].includes(hostname)) {
  await mongo.stop();
  throw new Error(`Refusing to run against a non-local database: ${hostname}`);
}

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  // Real environment variables take priority over .env in Next.js.
  env: {
    ...process.env,
    MONGODB_URI: uri,
    JWT_SECRET: "local-test-only",
    // Emails are printed in the terminal instead of sent.
    RESEND_API_KEY: "",
    // Drawings stay in the temporary database.
    CLOUDINARY_URL: "",
  },
});

const stop = async () => {
  child.kill();
  await mongo.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", stop);
console.log(`Temporary database: ${uri}`);
