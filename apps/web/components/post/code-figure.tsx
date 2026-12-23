import type { highlight } from "@/lib/highlight";
import { CopyButton } from "@/components/post/copy-button";

export type CodeLines = Awaited<ReturnType<typeof highlight>>;

interface CodeFigureProps {
  code: string;
  label: string;
  /** The colored code. Without it the code is plain, and still readable. */
  lines: CodeLines | null;
}

/** The look of a code block, for the editor preview and the public pages. */
export function CodeFigure({ code, label, lines }: CodeFigureProps) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-sm border bg-muted">
      <figcaption className="flex min-h-12 items-center justify-between gap-3 border-b pr-2 pl-4.5">
        <span className="truncate font-mono text-sm text-muted-foreground">{label}</span>
        <CopyButton text={code} />
      </figcaption>
      {/* tabIndex lets keyboard users scroll long lines. */}
      <pre
        tabIndex={0}
        role="region"
        aria-label={`Code: ${label}`}
        className="overflow-x-auto px-4.5 py-4 font-mono text-sm -outline-offset-2"
      >
        <CodeText code={code} lines={lines} />
      </pre>
    </figure>
  );
}

export function CodeText({ code, lines }: Pick<CodeFigureProps, "code" | "lines">) {
  return (
    <code>
      {lines
        ? lines.map((line, index) => (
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
  );
}

export const codeLabel = (language: string) =>
  language === "output" ? "Expected output" : language || "Code";
