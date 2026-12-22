import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
