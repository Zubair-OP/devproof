import type { Code, Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";

// Reads runnable blocks from Markdown. The format is in docs/BUILD_PLAN.md section 8.

export interface ParsedSnippet {
  /** Line of the opening fence in the Markdown text, starting at 1. */
  line: number;
  name: string;
  code: string;
  packages: string[];
  expectedOutput: string | null;
  checkEnabled: boolean;
}

export interface SnippetError {
  /** Line in the Markdown text, starting at 1. */
  line: number;
  message: string;
}

const PACKAGES_MAX = 5;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// An npm name with an optional scope. It has to start with a letter or number, so a value can
// never be a path, a URL or a command line option such as "-g".
const NPM_NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

/**
 * We only look for code blocks, so links, bold text and the like are not read. Some of them take
 * minutes on a text that was written to be slow, and one such post would block the whole API.
 */
const BLOCKS_ONLY = {
  disable: {
    null: [
      "attention",
      "autolink",
      "codeText",
      "definition",
      "hardBreakEscape",
      "htmlText",
      "labelEnd",
      "labelStartImage",
      "labelStartLink",
    ],
  },
};

// Lists and quotes inside each other are slow for the same reason. No real post reaches these limits.
const MARKERS_PER_LINE = 10;
const MARKERS_PER_POST = 2000;
const LINE_START = /^[ \t]*(?:(?:>|(?:[-+*]|\d{1,9}[.)])[ \t])[ \t]*)+/;

// A renderer reads the inline Markdown that we skip above, on the server for every reader. These
// characters start links, bold text and code. Many of them in one place make it very slow.
const INLINE_MARKERS = /[[\]*_~`]/g;
const INLINE_MARKERS_PER_BLOCK = 2000;
const INLINE_MARKERS_PER_POST = 5000;

/** A problem in one block. parseSnippets turns it into a SnippetError. */
class FormatError extends Error {}

export function parseSnippets(markdown: string): {
  snippets: ParsedSnippet[];
  errors: SnippetError[];
} {
  const tooNested = findTooNestedLine(markdown);
  if (tooNested) {
    const message = "There are too many lists or quotes here. Use fewer of them.";
    return { snippets: [], errors: [{ line: tooNested, message }] };
  }

  const { code: blocks, text } = findBlocks(fromMarkdown(markdown, { extensions: [BLOCKS_ONLY] }));
  const tooMarked = findTooMarkedLine(markdown, text);
  if (tooMarked) {
    const message = "There are too many links, bold parts or inline code here. Use fewer of them.";
    return { snippets: [], errors: [{ line: tooMarked, message }] };
  }

  const snippets = new Map<string, ParsedSnippet>();
  const errors: SnippetError[] = [];

  function readEach(selected: Code[], read: (block: Code) => void) {
    for (const block of selected) {
      try {
        read(block);
      } catch (error) {
        if (!(error instanceof FormatError)) throw error;
        errors.push({ line: block.position?.start.line ?? 1, message: error.message });
      }
    }
  }

  readEach(blocks.filter(isRunnable), (block) => {
    const snippet = readSnippet(block);
    if (snippets.has(snippet.name)) {
      throw new FormatError(`The name "${snippet.name}" is used twice. Use a different name.`);
    }
    snippets.set(snippet.name, snippet);
  });

  // Outputs come second, because an output block may stand above its code.
  readEach(
    blocks.filter((block) => block.lang === "output"),
    (block) => {
      const name = readOptions(block, ["for"]).get("for");
      if (!name) throw new FormatError("Add for=name to the output block.");
      const snippet = snippets.get(name);
      if (!snippet) throw new FormatError(`There is no runnable block with the name "${name}".`);
      if (snippet.expectedOutput !== null) {
        throw new FormatError(`The block "${name}" already has an output.`);
      }
      snippet.expectedOutput = block.value;
    },
  );

  errors.sort((a, b) => a.line - b.line);
  return { snippets: [...snippets.values()], errors };
}

/** Counts the list and quote markers at the start of each line. Returns the line over a limit. */
function findTooNestedLine(markdown: string): number | undefined {
  let total = 0;
  for (const [index, line] of markdown.split(/\r\n|\r|\n/).entries()) {
    const start = LINE_START.exec(line)?.[0] ?? "";
    const count = start.match(/[>\-+*]|\d+/g)?.length ?? 0;
    total += count;
    if (count > MARKERS_PER_LINE || total > MARKERS_PER_POST) return index + 1;
  }
  return undefined;
}

/** Counts the inline markers outside code blocks. Returns the line of the block over a limit. */
function findTooMarkedLine(markdown: string, blocks: Nodes[]): number | undefined {
  let total = 0;
  for (const { position } of blocks) {
    if (!position) continue;
    const source = markdown.slice(position.start.offset, position.end.offset);
    const count = source.match(INLINE_MARKERS)?.length ?? 0;
    total += count;
    if (count > INLINE_MARKERS_PER_BLOCK || total > INLINE_MARKERS_PER_POST) {
      return position.start.line;
    }
  }
  return undefined;
}

/** Finds the code and text blocks in the whole tree, also inside lists and quotes. */
function findBlocks(root: Nodes): { code: Code[]; text: Nodes[] } {
  const code: Code[] = [];
  const text: Nodes[] = [];
  const queue: Nodes[] = [root];
  // A list of open nodes instead of recursion, so very deep Markdown cannot fill the call stack.
  for (let node = queue.pop(); node; node = queue.pop()) {
    if (node.type === "code") code.push(node);
    // Indented code has no language. It is normal text inside a footnote, so it counts as text too.
    const isPlainCode = node.type === "code" && !node.lang;
    if (node.type === "paragraph" || node.type === "heading" || isPlainCode) text.push(node);
    else if ("children" in node) queue.push(...node.children.toReversed());
  }
  return { code, text };
}

const words = (block: Code) => (block.meta ?? "").split(/\s+/).filter(Boolean);
const isRunnable = (block: Code) => words(block).includes("run");

/** Reads "run name=x check=off" into a map. A word without "=" gets an empty value. */
function readOptions(block: Code, allowed: string[]): Map<string, string> {
  const options = new Map<string, string>();
  for (const word of words(block)) {
    const [key = "", ...rest] = word.split("=");
    if (!allowed.includes(key)) {
      throw new FormatError(`"${word}" is not a known option. Do not use spaces inside a value.`);
    }
    if (options.has(key)) throw new FormatError(`The option "${key}" is used twice.`);
    options.set(key, rest.join("="));
  }
  return options;
}

function readSnippet(block: Code): ParsedSnippet {
  if (block.lang !== "js") throw new FormatError("Only js blocks can be runnable.");
  const options = readOptions(block, ["run", "name", "packages", "check"]);

  const name = options.get("name");
  if (!name) throw new FormatError("Add name=your-name to the runnable block.");
  if (name.length > 50 || !NAME.test(name)) {
    throw new FormatError("Use small letters, numbers and single hyphens in the name.");
  }
  if (options.get("run")) throw new FormatError('Write "run" without a value.');

  const check = options.get("check");
  if (check !== undefined && check !== "off") {
    throw new FormatError("The check option can only be check=off.");
  }
  if (!block.value.trim()) throw new FormatError(`The block "${name}" is empty.`);

  return {
    line: block.position?.start.line ?? 1,
    name,
    code: block.value,
    packages: readPackages(options.get("packages")),
    expectedOutput: null,
    checkEnabled: check !== "off",
  };
}

function readPackages(value: string | undefined): string[] {
  if (value === undefined) return [];
  const packages = [...new Set(value.split(","))];
  for (const name of packages) {
    if (name.length > 214 || !NPM_NAME.test(name)) {
      throw new FormatError(`"${name}" is not a valid npm package name. Do not add a version.`);
    }
  }
  if (packages.length > PACKAGES_MAX) {
    throw new FormatError(`Use ${PACKAGES_MAX} packages or fewer.`);
  }
  return packages;
}
