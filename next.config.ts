import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  // The same page used to open at both addresses.
  redirects: async () => [
    { source: "/profile/settings", destination: "/settings", permanent: true },
  ],
};

export default nextConfig;
