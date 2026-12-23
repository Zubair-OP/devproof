import { CodeFigure, codeLabel } from "@/components/post/code-figure";
import { highlight } from "@/lib/highlight";

/** Colors the code on the server, so the page needs no JavaScript for it. */
export async function HighlightedCode({
  code,
  language,
  label = codeLabel(language),
}: {
  code: string;
  language: string;
  label?: string;
}) {
  const lines = await highlight(code, language).catch(() => null);
  return <CodeFigure code={code} label={label} lines={lines} />;
}
