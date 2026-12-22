import { cn } from "cn";
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  message: string;
  /** Use "error" when something failed, so it gets the error color and is read aloud. */
  tone?: "empty" | "error";
  action?: ReactNode;
}

export function EmptyState({ title, message, tone = "empty", action }: EmptyStateProps) {
  const isError = tone === "error";

  return (
    <div
      role={isError ? "alert" : undefined}
      className={cn("border-l-3 py-1 pl-5", isError ? "border-broken" : "border-input")}
    >
      <p className={cn("font-heading text-xl font-bold", isError && "text-broken")}>{title}</p>
      <p className="mt-1 max-w-prose text-muted-foreground">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
