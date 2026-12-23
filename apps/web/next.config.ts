import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  images: {
    // Cover images only come from our own bucket. CI builds without the address.
    remotePatterns: supabaseUrl
      ? [new URL("/storage/v1/object/public/post-images/**", supabaseUrl)]
      : [],
  },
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
