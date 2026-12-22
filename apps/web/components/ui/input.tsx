import { cn } from "cn";
import type { ComponentProps } from "react";

/** Shared look of text fields. Textarea and Select use it too. */
export const fieldStyles =
  "w-full min-w-0 rounded-sm border border-input bg-popover px-3 text-base text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-2 aria-invalid:border-broken";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldStyles, "h-11", className)} {...props} />;
}
