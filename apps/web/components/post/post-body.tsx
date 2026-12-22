import { CodeBlock } from "@/components/snippet/code-block";
import type { Block } from "@/lib/sample-data";

/** Shows the sample blocks. Phase 4 replaces this with real Markdown rendering. */
export function PostBody({ blocks }: { blocks: Block[] }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <h2 key={index} id={block.id} className="mt-6 scroll-mt-6 text-2xl">
              {block.text}
            </h2>
          );
        }
        if (block.type === "code") {
          return (
            <div key={index} className="my-2">
              <CodeBlock block={block} />
            </div>
          );
        }
        return (
          <p key={index} className="max-w-prose">
            <InlineCode text={block.text} />
          </p>
        );
      })}
    </div>
  );
}

/** Turns `text` between backticks into code. */
function InlineCode({ text }: { text: string }) {
  return text.split("`").map((part, index) =>
    index % 2 === 1 ? (
      <code key={index} className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.85em]">
        {part}
      </code>
    ) : (
      part
    ),
  );
}
