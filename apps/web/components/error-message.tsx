"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { reportError } from "@/lib/report-error";

interface ErrorMessageProps {
  message: string;
  error: unknown;
  /** Loads the broken part of the page again. */
  retry: () => void;
}

/** What visitors see when a page breaks. */
export function ErrorMessage({ message, error, retry }: ErrorMessageProps) {
  useEffect(() => void reportError(error), [error]);

  return (
    <div className="py-10 sm:py-14">
      <h1 className="sr-only">Error</h1>
      <EmptyState
        tone="error"
        title="This page did not load"
        message={message}
        action={<Button onClick={retry}>Try again</Button>}
      />
    </div>
  );
}
