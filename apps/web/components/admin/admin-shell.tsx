"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/lib/use-me";

const PAGES = [
  { href: "/admin/reports", name: "Reports" },
  { href: "/admin/users", name: "Users" },
  { href: "/admin/posts", name: "Posts" },
  { href: "/admin/comments", name: "Comments" },
];

/** The links between the admin pages. The API checks the role again on every request. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: me, isPending, isError, refetch } = useMe();

  if (isPending) return <Skeleton className="h-72" />;
  if (isError) {
    return (
      <EmptyState
        tone="error"
        title="This page did not load"
        message="The server did not answer."
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    );
  }
  if (me?.role !== "ADMIN" || me.isBanned) {
    return (
      <EmptyState
        title="This page is only for admins"
        message="Your account cannot open it."
        action={
          <Link href="/" className={buttonVariants()}>
            Go to the home page
          </Link>
        }
      />
    );
  }

  return (
    <>
      <nav aria-label="Admin" className="mb-8 flex flex-wrap gap-x-6 border-b">
        {PAGES.map(({ href, name }) => {
          const isHere = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isHere ? "page" : undefined}
              className={cn(
                "-mb-px flex min-h-11 items-center border-b-3 font-heading text-[1rem] font-semibold -outline-offset-2",
                isHere
                  ? "border-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {name}
            </Link>
          );
        })}
      </nav>
      {children}
    </>
  );
}
