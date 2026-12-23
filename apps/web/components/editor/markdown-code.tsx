"use client";

import { useEffect, useState } from "react";
import { CodeFigure, codeLabel, type CodeLines } from "@/components/post/code-figure";

/** A code block in the preview. The text shows at once, and the colors follow with Shiki. */
export function MarkdownCode({ code, language }: { code: string; language: string }) {
  const [colored, setColored] = useState<{ code: string; lines: CodeLines } | null>(null);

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

  return (
    <CodeFigure
      code={code}
      label={codeLabel(language)}
      lines={colored?.code === code ? colored.lines : null}
    />
  );
}
