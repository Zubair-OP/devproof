import { cn } from "cn";
import type { ComponentProps } from "react";
import { fieldStyles } from "@/components/ui/input";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldStyles, "min-h-24 py-2.5", className)} {...props} />;
}
