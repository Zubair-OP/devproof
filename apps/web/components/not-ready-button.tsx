"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ComponentProps } from "react";

/**
 * A button for a feature from a later phase. It says so instead of doing nothing.
 * Every use of it must be gone before launch.
 */
export function NotReadyButton(props: ComponentProps<typeof Button>) {
  return <Button {...props} onClick={() => toast.info("This part is not built yet.")} />;
}
