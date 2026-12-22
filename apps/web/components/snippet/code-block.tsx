import { NotReadyButton } from "@/components/not-ready-button";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { highlight } from "@/lib/highlight";
import type { CodeBlockData } from "@/lib/sample-data";

interface CodeBlockProps {
  block: CodeBlockData;
  /** The home page shows the badge above the title, so it hides this one. */
  showBadge?: boolean;
}

/** Highlights on the server, so the code is readable without JavaScript. */
export async function CodeBlock({ block, showBadge = true }: CodeBlockProps) {
  const lines = await highlight(block.code);
  const { snippet } = block;

  return (
    <div className="min-w-0 overflow-hidden rounded-sm border bg-muted">
      <div className="flex min-h-12 items-center justify-between gap-3 border-b pr-2 pl-4.5">
        <span className="truncate font-mono text-sm text-muted-foreground">{block.name}.js</span>
        {snippet && (
          <NotReadyButton variant="outline" size="sm">
            Run
          </NotReadyButton>
        )}
      </div>
      {/* tabIndex lets keyboard users scroll long lines. */}
      <pre
        tabIndex={0}
        role="region"
        aria-label={`Code: ${block.name}.js`}
        className="overflow-x-auto px-4.5 py-4 font-mono text-sm -outline-offset-2"
      >
        <code>
          {lines.map((line, index) => (
            <span key={index}>
              {line.map((token) => (
                <span key={token.offset} style={{ color: token.color }}>
                  {token.content}
                </span>
              ))}
              {"\n"}
            </span>
          ))}
        </code>
      </pre>
      {block.output && (
        <OutputLine label="Expected output" className="text-muted-foreground">
          {block.output}
        </OutputLine>
      )}
      {snippet?.error && (
        <OutputLine label="Error in the last check" className="text-broken">
          {snippet.error}
        </OutputLine>
      )}
      {snippet && showBadge && (
        <div className="border-t bg-background p-3">
          <VerificationBadge status={snippet.status} checkedAt={snippet.checkedAt} />
        </div>
      )}
    </div>
  );
}

function OutputLine(props: { label: string; className: string; children: string }) {
  return (
    <div className="border-t px-4.5 py-3 text-sm">
      <p className="font-heading text-xs text-muted-foreground">{props.label}</p>
      <pre className={`mt-0.5 font-mono break-words whitespace-pre-wrap ${props.className}`}>
        {props.children}
      </pre>
    </div>
  );
}
