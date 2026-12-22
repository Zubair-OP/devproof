"use client";

import { CheckIcon, InfoIcon, XIcon } from "lucide-react";
import { Toaster as Sonner } from "sonner";

/** Shows toast messages. Call toast(), toast.success() or toast.error() from "sonner". */
export function Toaster() {
  return (
    <Sonner
      icons={{
        success: <CheckIcon aria-hidden className="size-5 text-working" />,
        error: <XIcon aria-hidden className="size-5 text-broken" />,
        info: <InfoIcon aria-hidden className="size-5 text-muted-foreground" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-center gap-3 rounded-lg border bg-popover px-4 py-3 font-heading text-sm text-foreground shadow-popup",
        },
      }}
    />
  );
}
