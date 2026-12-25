"use client";

import { ErrorMessage } from "@/components/error-message";
import { SiteShell } from "@/components/site-shell";

/** For every other page. It takes the place of their layout, so the header is added here. */
export default function PageError(props: { error: unknown; retry: () => void }) {
  return (
    <SiteShell>
      <ErrorMessage message="Something broke on this page. Try again in a minute." {...props} />
    </SiteShell>
  );
}
