import { CodeFigure, codeLabel, CodeText } from "@/components/post/code-figure";
import type { CodeProps } from "@/components/post/render-markdown";
import { RunnableBlock } from "@/components/snippet/runnable-block";
import { highlight } from "@/lib/highlight";

/** Colors the code on the server, so the page needs no JavaScript for it. */
export async function HighlightedCode({
  code,
  language,
  snippet,
  check,
  label = codeLabel(language),
}: CodeProps & { label?: string }) {
  const lines = await highlight(code, language).catch(() => null);
  if (!snippet) return <CodeFigure code={code} label={label} lines={lines} />;
  return (
    <RunnableBlock name={snippet.name} code={code} packages={snippet.packages} check={check}>
      <CodeText code={code} lines={lines} />
    </RunnableBlock>
  );
}
