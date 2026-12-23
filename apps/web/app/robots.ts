import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

/** Private pages are not blocked here. They say "noindex", and a crawler has to read that. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${publicEnv.siteUrl}/sitemap.xml`,
  };
}
