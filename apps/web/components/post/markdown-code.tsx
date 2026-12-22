"use client";

import { useEffect, useState } from "react";
import type { highlight } from "@/lib/highlight";

type Lines = Awaited<ReturnType<typeof highlight>>;

/** A code block. The text shows at once, and the colors follow when Shiki has loaded. */
export function MarkdownCode({ code, language }: { code: string; language: string }) {
  const [colored, setColored] = useState<{ code: string; lines: Lines } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    // Shiki is large, so it loads only when a post has code.
    import("@/lib/highlight")
      .then(({ highlight }) => highlight(code, language))
      .then((lines) => isCurrent && setColored({ code, lines }))
      .catch(() => {}); // Without colors the code is still readable.
    return () => {
      isCurrent = false;
    };
  }, [code, language]);

  const label = language === "output" ? "Expected output" : language || "Code";

  return (
    <figure className="min-w-0 overflow-hidden rounded-sm border bg-muted">
      <figcaption className="border-b px-4.5 py-2 font-mono text-sm text-muted-foreground">
        {label}
      </figcaption>
      {/* tabIndex lets keyboard users scroll long lines. */}
      <pre
        tabIndex={0}
        role="region"
        aria-label={label}
        className="overflow-x-auto px-4.5 py-4 font-mono text-sm -outline-offset-2"
      >
        <code>
          {colored?.code === code
            ? colored.lines.map((line, index) => (
                <span key={index}>
                  {line.map((token) => (
                    <span key={token.offset} style={{ color: token.color }}>
                      {token.content}
                    </span>
                  ))}
                  {"\n"}
                </span>
              ))
            : code}
        </code>
      </pre>
    </figure>
  );
}
