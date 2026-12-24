"use client";

import type { AdminPage } from "@devproof/shared";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

/** The search form above a list. An empty search shows everything again. */
export function AdminSearch({
  label,
  onSearch,
}: {
  label: string;
  onSearch: (text: string) => void;
}) {
  const [text, setText] = useState("");

  function search(event: FormEvent) {
    event.preventDefault();
    onSearch(text.trim());
  }

  return (
    <form role="search" onSubmit={search} className="mb-6 flex max-w-xl items-end gap-3">
      <div className="min-w-0 flex-1">
        <Field id="admin-search" label={label}>
          <Input
            id="admin-search"
            type="search"
            maxLength={100}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </Field>
      </div>
      <Button type="submit">
        <SearchIcon aria-hidden />
        Search
      </Button>
    </form>
  );
}

interface AdminListProps<Item> {
  list: UseInfiniteQueryResult<InfiniteData<AdminPage<Item>>>;
  empty: { title: string; message: string };
  children: (item: Item) => ReactNode;
}

/** The rows with their loading, error and empty states. */
export function AdminList<Item extends { id: string }>({
  list,
  empty,
  children,
}: AdminListProps<Item>) {
  if (list.isPending) {
    return (
      <div role="status" className="grid gap-5">
        <span className="sr-only">Loading</span>
        {[1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-24" />
        ))}
      </div>
    );
  }
  if (!list.data) {
    return (
      <EmptyState
        tone="error"
        title="The list did not load"
        message={list.error?.message ?? "The server did not answer."}
        action={<Button onClick={() => void list.refetch()}>Try again</Button>}
      />
    );
  }

  const items = list.data.pages.flatMap((page) => page.items);
  if (items.length === 0) return <EmptyState {...empty} />;

  return (
    <>
      <ul className="border-t">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b py-5 lg:items-center"
          >
            {children(item)}
          </li>
        ))}
      </ul>
      {list.hasNextPage && (
        <Button
          variant="outline"
          className="mt-6"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? "Loading" : "Show more"}
        </Button>
      )}
    </>
  );
}

/** The text of a row on the left, its buttons on the right or below. */
export function RowText({ children }: { children: ReactNode }) {
  return <div className="min-w-0 flex-[1_1_20rem]">{children}</div>;
}
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="-ml-4.5 flex flex-wrap sm:ml-0">{children}</div>;
}
