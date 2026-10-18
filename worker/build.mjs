// Bundles the worker into a single file so its Docker image needs no
// node_modules (except bull-board's static UI assets, copied separately).
import { build } from "esbuild";

await build({
  entryPoints: ["worker/index.ts"],
  outfile: "dist/worker/index.js",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  sourcemap: true,
  tsconfig: "tsconfig.json",
  external: [
    // Optional native/peer deps of the MongoDB driver we don't use
    "kerberos",
    "snappy",
    "@mongodb-js/zstd",
    "mongodb-client-encryption",
    "gcp-metadata",
    "socks",
    "aws4",
    "@aws-sdk/credential-providers",
    // Dev-only log formatter; bull-board serves its UI from disk
    "pino-pretty",
    "@bull-board/ui",
  ],
  logLevel: "info",
});
