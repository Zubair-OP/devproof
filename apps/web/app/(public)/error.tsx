"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Shown when the API does not answer. */
export default function PublicError({ retry }: { retry: () => void }) {
  return (
    <div className="py-10 sm:py-14">
      <h1 className="sr-only">Error</h1>
      <EmptyState
        tone="error"
        title="This page did not load"
        message="The server did not answer. It may be starting, so try again in a minute."
        action={<Button onClick={retry}>Try again</Button>}
      />
    </div>
  );
}
