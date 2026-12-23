import { useMemo } from "react";
import { MarkdownCode } from "@/components/editor/markdown-code";
import { renderMarkdown } from "@/components/post/render-markdown";

/** The preview in the editor. It runs in the browser, so the code gets its colors there. */
export function MarkdownPreview({ content }: { content: string }) {
  return useMemo(() => renderMarkdown(content, MarkdownCode).body, [content]);
}
