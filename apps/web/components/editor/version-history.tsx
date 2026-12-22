"use client";

import { cn } from "cn";
import { useMemo, useState } from "react";
import { LoadError } from "@/components/editor/post-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { diffRows, type DiffRow } from "@/lib/diff";
import { formatDateTime } from "@/lib/format-date";
import { postTitle, useDraft, useVersion, useVersions } from "@/lib/posts";

const DRAFT = "draft";

export function VersionHistory({ postId }: { postId: string }) {
  const draft = useDraft(postId);
  const list = useVersions(postId);
  // Null means the author has not picked one yet.
  const [older, setOlder] = useState<string | null>(null);
  const [newer, setNewer] = useState(DRAFT);

  if (draft.error ?? list.error) {
    return (
      <LoadError
        error={draft.error ?? list.error}
        onRetry={() => {
          void draft.refetch();
          void list.refetch();
        }}
      />
    );
  }
  if (!draft.data || !list.data) return <HistorySkeleton />;

  const versions = list.data.pages.flatMap((page) => page.versions);
  const [latest] = versions;
  const options = versions.map(({ number, createdAt }) => ({
    value: String(number),
    label: `Version ${number}, ${formatDateTime(createdAt)}`,
  }));

  return (
    <>
      <h1 className="text-3xl break-words">{postTitle(draft.data.title)}</h1>
      <p className="mt-2 text-muted-foreground">Compare two versions of your post.</p>
      <a href={`/editor/${postId}`} className={cn(buttonVariants({ variant: "outline" }), "mt-5")}>
        Back to the editor
      </a>

      {!latest ? (
        <div className="mt-8">
          <EmptyState
            title="No versions yet"
            message="Each time you publish, DevProof keeps a version here."
          />
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            <Field id="older" label="Compare">
              <Select
                id="older"
                options={options}
                defaultValue={String(latest.number)}
                onValueChange={setOlder}
              />
            </Field>
            <Field id="newer" label="With">
              <Select
                id="newer"
                options={[{ value: DRAFT, label: "Current draft" }, ...options]}
                defaultValue={DRAFT}
                onValueChange={setNewer}
              />
            </Field>
          </div>
          <Comparison
            postId={postId}
            older={Number(older ?? latest.number)}
            newer={newer === DRAFT ? null : Number(newer)}
            draftText={asText(draft.data.title, draft.data.draftContent)}
          />

          <h2 className="mt-12 border-t-3 border-foreground pt-6 text-2xl">All versions</h2>
          <ol className="mt-2">
            {versions.map((version) => (
              <li key={version.number} className="border-b py-4">
                <p className="font-heading font-semibold">Version {version.number}</p>
                <p className="text-sm text-muted-foreground">
                  <time dateTime={version.createdAt}>{formatDateTime(version.createdAt)}</time>
                </p>
                {version.changeNote && <p className="mt-1 break-words">{version.changeNote}</p>}
              </li>
            ))}
          </ol>
          {list.hasNextPage && (
            <Button
              variant="outline"
              className="mt-6"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {list.isFetchingNextPage ? "Loading" : "Show older versions"}
            </Button>
          )}
        </>
      )}
    </>
  );
}

/** The title is part of the text, so a new title shows up in the comparison too. */
const asText = (title: string, content: string) => `${title}\n\n${content}`;

interface ComparisonProps {
  postId: string;
  older: number;
  /** Null compares with the current draft. */
  newer: number | null;
  draftText: string;
}

function Comparison({ postId, older, newer, draftText }: ComparisonProps) {
  const before = useVersion(postId, older);
  const after = useVersion(postId, newer);

  const beforeText = before.data && asText(before.data.title, before.data.content);
  const afterText =
    newer === null ? draftText : after.data && asText(after.data.title, after.data.content);
  const rows = useMemo(
    () =>
      beforeText === undefined || afterText === undefined ? null : diffRows(beforeText, afterText),
    [beforeText, afterText],
  );

  if (before.error ?? after.error) {
    return (
      <div className="mt-6">
        <EmptyState
          tone="error"
          title="The versions did not load"
          message="The server did not answer."
          action={
            <Button
              onClick={() => {
                if (before.error) void before.refetch();
                if (after.error) void after.refetch();
              }}
            >
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  if (!rows) return <Skeleton className="mt-6 h-64" />;

  const count = (type: DiffRow["type"]) => rows.filter((row) => row.type === type).length;
  const [added, removed] = [count("added"), count("removed")];

  return (
    <>
      <p role="status" className="mt-6 font-heading font-semibold">
        {added + removed === 0
          ? "The title and text are the same."
          : `${lines(added)} added, ${lines(removed)} removed`}
      </p>
      {added + removed > 0 && (
        <div
          tabIndex={0}
          role="region"
          aria-label="Changes"
          className="mt-3 overflow-hidden rounded-sm border py-2 font-mono text-sm"
        >
          {rows.map((row, index) => (
            <Row key={index} row={row} />
          ))}
        </div>
      )}
    </>
  );
}

const lines = (count: number) => `${count} ${count === 1 ? "line" : "lines"}`;

const ROW_STYLES = {
  added: { sign: "+", label: "Added: ", className: "bg-working/15" },
  removed: { sign: "-", label: "Removed: ", className: "bg-broken/15" },
  same: { sign: "", label: "", className: "" },
};

/** The sign and the hidden label mean that color is never the only difference. */
function Row({ row }: { row: DiffRow }) {
  if (row.type === "skipped") {
    return (
      <p className="my-1 border-y bg-muted px-3 py-1 text-muted-foreground">
        {lines(row.count)} without changes
      </p>
    );
  }
  const { sign, label, className } = ROW_STYLES[row.type];
  return (
    <div className={cn("flex gap-3 px-3", className)}>
      <span aria-hidden className="w-2 shrink-0 font-bold select-none">
        {sign}
      </span>
      <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">
        {label && <span className="sr-only">{label}</span>}
        {row.text || " "}
      </span>
    </div>
  );
}

function HistorySkeleton() {
  return (
    <div role="status" className="grid gap-5">
      <span className="sr-only">Loading the versions</span>
      <Skeleton className="h-11 w-2/3" />
      <Skeleton className="h-11" />
      <Skeleton className="h-64" />
    </div>
  );
}
