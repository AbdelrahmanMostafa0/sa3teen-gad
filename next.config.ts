import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: false,
  // pino spawns worker threads for transports; keep it out of the bundle
  serverExternalPackages: ["pino", "pino-pretty", "ioredis"],
};

export default nextConfig;
