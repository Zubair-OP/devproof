"use client";

import type { SnippetCheck, SnippetState } from "@devproof/shared";
import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";
import { useId, useState } from "react";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format-date";

const RESULTS = {
  PASSED: { label: "Working", color: "text-working" },
  FAILED: { label: "Broken", color: "text-broken" },
  SYSTEM_ERROR: { label: "Could not check", color: "text-unchecked" },
};

/** The stamp of one runnable block, and the details of its last checks. */
export function CheckPanel({ snippet }: { snippet: SnippetState }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="border-t bg-background">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4.5 py-3">
        <VerificationBadge
          status={snippet.status}
          checkedAt={snippet.checkedAt}
          note={snippet.checkEnabled ? undefined : "Daily check is off"}
        />
        {snippet.checkEnabled && (
          <Button
            size="sm"
            variant="ghost"
            className="-ml-4 sm:ml-0"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen(!isOpen)}
          >
            Check details
            <span className="sr-only"> of {snippet.name}</span>
            <ChevronDownIcon aria-hidden className={cn(isOpen && "rotate-180")} />
          </Button>
        )}
      </div>
      <div id={panelId} hidden={!isOpen} className="border-t px-4.5 py-4 text-sm">
        {isOpen && <CheckDetails snippet={snippet} />}
      </div>
    </div>
  );
}

function CheckDetails({ snippet }: { snippet: SnippetState }) {
  const { data, isPending, refetch } = useQuery({
    queryKey: ["checks", snippet.id],
    queryFn: async () =>
      (await api<{ checks: SnippetCheck[] }>(`/snippets/${snippet.id}/checks`)).checks,
  });

  if (isPending) {
    return (
      <div role="status" className="grid gap-3">
        <span className="sr-only">Loading the checks</span>
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (!data) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p>The checks did not load.</p>
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const [last] = data;
  if (!last) {
    return (
      <p>
        {snippet.checkedAt
          ? "This code was last checked in an earlier version of the post. It did not change since then."
          : "This code waits for its first check. Checks run every night."}
      </p>
    );
  }

  // The badge comes from the last check that really ran, so the details have to match it.
  const shown = data.find(({ result }) => result !== "SYSTEM_ERROR") ?? last;
  const packages = Object.entries(shown.packages);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
        <Fact name="Node.js">{shown.nodeVersion ?? "Not known"}</Fact>
        <Fact name="Packages">
          {packages.length > 0
            ? packages.map(([name, version]) => `${name} ${version}`).join(", ")
            : "None"}
        </Fact>
      </dl>
      {shown.errorMessage && (
        <PrintedText title="What went wrong" text={shown.errorMessage} isError />
      )}
      {shown.output && <PrintedText title="Output" text={shown.output} />}
      <section aria-label={`Last checks of ${snippet.name}`}>
        <h4 className="font-heading font-semibold">
          Last {data.length === 1 ? "check" : "checks"}
        </h4>
        <ol className="mt-1">
          {data.map(({ id, result, checkedAt }) => (
            <li
              key={id}
              className="flex flex-wrap justify-between gap-x-4 border-b py-1.5 last:border-0"
            >
              <span className={cn("font-heading font-semibold", RESULTS[result].color)}>
                {RESULTS[result].label}
              </span>
              <time dateTime={checkedAt} className="text-muted-foreground">
                {formatDateTime(checkedAt)}
              </time>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: string }) {
  return (
    <>
      <dt className="font-heading font-semibold">{name}</dt>
      <dd className="font-mono break-words">{children}</dd>
    </>
  );
}

function PrintedText({ title, text, isError }: { title: string; text: string; isError?: boolean }) {
  return (
    <section aria-label={title}>
      <h4 className="font-heading font-semibold">{title}</h4>
      <pre
        tabIndex={0}
        role="region"
        aria-label={title}
        className={cn(
          "mt-1 max-h-60 overflow-auto rounded-sm border bg-muted px-3 py-2 font-mono break-words whitespace-pre-wrap",
          isError && "text-broken",
        )}
      >
        {text}
      </pre>
    </section>
  );
}
