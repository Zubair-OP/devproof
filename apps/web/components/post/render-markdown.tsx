import { parseSnippets, type ParsedSnippet, type SnippetState } from "@devproof/shared";
import Link from "next/link";
import type { ComponentType, ReactElement } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { rehypeHeadings, type Heading } from "@/lib/headings";

// remark already puts "user-content-" in front of footnote IDs. A second one breaks their links.
const schema = { ...defaultSchema, clobberPrefix: "" };

const components: Components = {
  // There is no h1, because rehypeHeadings starts at h2.
  h2: ({ children, id }) => (
    <h2 id={id} className="mt-6 scroll-mt-6 text-2xl">
      {children}
    </h2>
  ),
  h3: ({ children, id }) => (
    <h3 id={id} className="mt-4 scroll-mt-6 text-xl">
      {children}
    </h3>
  ),
  h4: ({ children, id }) => (
    <h4 id={id} className="mt-2 scroll-mt-6 font-heading font-bold">
      {children}
    </h4>
  ),
  p: ({ children }) => <p className="max-w-prose">{children}</p>,
  ul: ({ children }) => <ul className="grid max-w-prose list-disc gap-1.5 pl-6">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="grid max-w-prose list-decimal gap-1.5 pl-6">
      {children}
    </ol>
  ),
  li: ({ children, id }) => <li id={id}>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="grid max-w-prose gap-3 border-l-3 border-input pl-5 text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-t" />,
  a: ({ children, href = "", id }) => {
    const className = "text-primary underline underline-offset-4 break-words hover:no-underline";
    // rehype-sanitize removed a dangerous address. Without one it is only text.
    if (!href) return <span>{children}</span>;
    // Links inside the page, for example footnotes.
    if (href.startsWith("#")) {
      return (
        <a id={id} href={href} className={className}>
          {children}
        </a>
      );
    }
    // A new tab keeps the post, or the open editor, where it is.
    return (
      <Link href={href} target="_blank" rel="noopener noreferrer nofollow" className={className}>
        {children}
      </Link>
    );
  },
  img: ({ src, alt = "" }) => (
    // The size is not known and any address is allowed, so next/image cannot be used.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" className="h-auto max-w-full rounded-sm border" />
  ),
  table: ({ children }) => (
    <div tabIndex={0} role="region" aria-label="Table" className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:font-heading">
        {children}
      </table>
    </div>
  ),
  code: ({ children }) => (
    <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.85em] break-words">
      {children}
    </code>
  ),
};

export interface CodeProps {
  code: string;
  language: string;
  /** Only for a runnable block without format errors. */
  snippet?: ParsedSnippet;
  /** The last daily check of the block, on public pages. */
  check?: SnippetState;
}
export type CodeComponent = ComponentType<CodeProps>;

/** A code block is a pre with one code element inside. */
function preWith(
  Code: CodeComponent,
  snippets: ParsedSnippet[],
  checks: SnippetState[],
): Components["pre"] {
  return function Pre({ node }) {
    const code = node?.children[0];
    if (code?.type !== "element") return null;
    const text = code.children[0];
    const classes = code.properties.className;
    const language = Array.isArray(classes) ? String(classes[0]).replace("language-", "") : "";
    // Two blocks cannot start on the same line, so the line finds the right one.
    const snippet = snippets.find(({ line }) => line === node?.position?.start.line);
    return (
      <Code
        code={text?.type === "text" ? text.value.replace(/\n$/, "") : ""}
        language={language}
        snippet={snippet}
        check={snippet && checks.find(({ name }) => name === snippet.name)}
      />
    );
  };
}

/**
 * Turns a post written in Markdown into elements, and lists its headings. Two layers keep it safe:
 * react-markdown never turns HTML in the text into real elements, and rehype-sanitize removes that
 * HTML and all dangerous links.
 *
 * The editor and the post page color code in different ways, so each gives its own component.
 */
export function renderMarkdown(
  content: string,
  Code: CodeComponent,
  checks: SnippetState[] = [],
): { body: ReactElement; headings: Heading[] } {
  const headings: Heading[] = [];
  const { snippets } = parseSnippets(content);
  // Called as a function and not as an element, so the headings are known right away.
  const body = ReactMarkdown({
    children: content,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [
      [rehypeSanitize, schema],
      [rehypeHeadings, headings],
    ],
    components: { ...components, pre: preWith(Code, snippets, checks) },
  });
  return { body: <div className="grid grid-cols-[minmax(0,1fr)] gap-5">{body}</div>, headings };
}
