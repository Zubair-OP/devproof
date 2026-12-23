"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** A function gives the text at the moment of the click, for code that the reader can change. */
export function CopyButton({ text }: { text: string | (() => string) }) {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(typeof text === "string" ? text : text());
      setIsCopied(true);
    } catch {
      toast.error("The code was not copied. Select it and copy it by hand.");
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={copy}>
      {/* The live region reads the new word aloud. */}
      <span aria-live="polite">{isCopied ? "Copied" : "Copy"}</span>
      <span className="sr-only"> code</span>
    </Button>
  );
}
