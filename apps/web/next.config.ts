import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  images: {
    // Cover images only come from our own bucket. CI builds without the address.
    remotePatterns: supabaseUrl
      ? [new URL("/storage/v1/object/public/post-images/**", supabaseUrl)]
      : [],
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: securityHeaders({
        apiUrl: process.env.NEXT_PUBLIC_API_URL,
        supabaseUrl,
        sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        isDev: process.env.NODE_ENV === "development",
      }),
    },
  ],
  // The name of the framework helps only attackers.
  poweredByHeader: false,
  // Project rules live in the root CLAUDE.md, so Next.js must not write its own AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
