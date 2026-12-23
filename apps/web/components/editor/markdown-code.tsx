"use client";

import { useEffect, useState } from "react";
import { CodeFigure, codeLabel, CodeText, type CodeLines } from "@/components/post/code-figure";
import type { CodeProps } from "@/components/post/render-markdown";
import { RunnableBlock } from "@/components/snippet/runnable-block";

/** A code block in the preview. The text shows at once, and the colors follow with Shiki. */
export function MarkdownCode({ code, language, snippet }: CodeProps) {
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

  const lines = colored?.code === code ? colored.lines : null;
  if (!snippet) return <CodeFigure code={code} label={codeLabel(language)} lines={lines} />;
  return (
    <RunnableBlock name={snippet.name} code={code} packages={snippet.packages}>
      <CodeText code={code} lines={lines} />
    </RunnableBlock>
  );
}
