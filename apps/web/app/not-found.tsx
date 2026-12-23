import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = { title: "Page not found" };

/** For addresses that match no page. They have no layout, so the header is added here. */
export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundMessage />
    </SiteShell>
  );
}
