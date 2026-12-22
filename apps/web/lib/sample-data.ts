// Sample posts for the static screens of Phase 1. Phase 4 replaces them with real data.
// Every snippet was run once with Node.js, and the outputs and the error are real.

export type SnippetStatus = "WORKING" | "BROKEN" | "NOT_CHECKED";

export interface CodeBlockData {
  type: "code";
  name: string;
  code: string;
  packages?: string[];
  output?: string;
  /** Missing for plain code that readers cannot run. */
  snippet?: { status: SnippetStatus; checkedAt: string | null; error?: string };
}

export type Block =
  { type: "text"; text: string } | { type: "heading"; id: string; text: string } | CodeBlockData;

export interface Post {
  slug: string;
  title: string;
  excerpt: string;
  author: string;
  authorBio: string;
  publishedAt: string;
  tags: string[];
  blocks: Block[];
}

const sana = {
  author: "Sana Malik",
  authorBio: "Writes about small JavaScript features that replace a package.",
};
const omar = {
  author: "Omar Farooq",
  authorBio: "Builds command line tools with Node.js.",
};

export const posts: Post[] = [
  {
    slug: "group-an-array-without-lodash",
    title: "Group an array without lodash",
    excerpt: "Object.groupBy does in one line what many projects still install a package for.",
    ...sana,
    publishedAt: "2026-12-18T09:00:00Z",
    tags: ["javascript", "arrays"],
    blocks: [
      {
        type: "text",
        text: "Grouping a list is a common job. You have posts and want them by tag, or orders and want them by month. For years the usual answer was `groupBy` from lodash. JavaScript now has its own version, and it works in Node.js and in every current browser.",
      },
      { type: "heading", id: "group-by-a-text-value", text: "Group by a text value" },
      {
        type: "text",
        text: "Pass the list and a function that returns the group name. The result is an object with one key for each group, and each key holds the matching items.",
      },
      {
        type: "code",
        name: "group-by-tag",
        code: `const posts = [
  { title: "Zod basics", tag: "validation" },
  { title: "Zod in forms", tag: "validation" },
  { title: "Your first queue", tag: "node" },
];

const byTag = Object.groupBy(posts, (post) => post.tag);
console.log(Object.keys(byTag));`,
        output: "[ 'validation', 'node' ]",
        snippet: { status: "WORKING", checkedAt: "2026-12-22T02:10:00Z" },
      },
      {
        type: "text",
        text: "The groups appear in the order in which they were first found. A group with no items is not in the result, so `byTag.css` is `undefined` here and not an empty list.",
      },
      { type: "heading", id: "group-by-an-object", text: "Group by an object" },
      {
        type: "text",
        text: "Object keys are always text. When the group itself is an object, use `Map.groupBy`. It works the same way but returns a Map, so the key stays the object you started with.",
      },
      {
        type: "code",
        name: "group-by-author",
        code: `const sana = { name: "Sana" };
const omar = { name: "Omar" };

const posts = [
  { title: "Zod basics", author: sana },
  { title: "Your first queue", author: omar },
  { title: "Zod in forms", author: sana },
];

const byAuthor = Map.groupBy(posts, (post) => post.author);
console.log(byAuthor.get(sana).length);`,
        output: "2",
        snippet: { status: "WORKING", checkedAt: "2026-12-22T02:10:00Z" },
      },
      { type: "heading", id: "one-thing-to-watch", text: "One thing to watch" },
      {
        type: "text",
        text: "The object from `Object.groupBy` has no prototype. Calls such as `byTag.hasOwnProperty()` fail on it. Use `Object.hasOwn(byTag, key)` instead, which works on every object.",
      },
    ],
  },
  {
    slug: "color-your-terminal-output-with-chalk",
    title: "Color your terminal output with chalk",
    excerpt: "A small logger for scripts that prints success in green and problems in red.",
    ...omar,
    publishedAt: "2026-12-02T09:00:00Z",
    tags: ["node", "cli"],
    blocks: [
      {
        type: "text",
        text: "When a script prints forty lines, the one that matters is easy to miss. Color fixes that. The chalk package wraps text in the right codes, so you do not have to remember them.",
      },
      { type: "heading", id: "print-in-green", text: "Print in green" },
      {
        type: "text",
        text: "Load chalk and call the color you want as a function. It returns a normal string, so you can pass it to `console.log`.",
      },
      {
        type: "code",
        name: "green-message",
        packages: ["chalk"],
        code: `const chalk = require("chalk");

console.log(chalk.green("Server ready"));`,
        output: "Server ready",
        snippet: {
          status: "BROKEN",
          checkedAt: "2026-12-22T02:11:00Z",
          error: "TypeError: chalk.green is not a function",
        },
      },
      { type: "heading", id: "keep-colors-for-meaning", text: "Keep colors for meaning" },
      {
        type: "text",
        text: "Pick one color for success and one for problems, and leave the rest plain. If every line has a color, none of them stands out.",
      },
    ],
  },
  {
    slug: "check-environment-variables-with-zod",
    title: "Check environment variables with Zod",
    excerpt: "Stop the server at startup when a value is wrong, and never print the value itself.",
    ...sana,
    publishedAt: "2026-11-29T09:00:00Z",
    tags: ["zod", "node"],
    blocks: [
      {
        type: "text",
        text: "A missing environment variable often shows up hours later, as a strange error far from its cause. Check all of them once, when the server starts.",
      },
      { type: "heading", id: "describe-what-you-expect", text: "Describe what you expect" },
      {
        type: "text",
        text: "Environment variables are always text. `z.coerce.number()` turns the text into a number first and then checks it.",
      },
      {
        type: "code",
        name: "check-port",
        packages: ["zod"],
        code: `import { z } from "zod";

const schema = z.object({ PORT: z.coerce.number().int() });
const result = schema.safeParse({ PORT: "abc" });

console.log(result.success, result.error.issues[0].path[0]);`,
        output: "false PORT",
        snippet: { status: "WORKING", checkedAt: "2026-12-22T02:10:00Z" },
      },
      { type: "heading", id: "hide-the-value", text: "Hide the value" },
      {
        type: "text",
        text: "Print the name of the variable and the reason. Do not print the value, because it can be a password.",
      },
    ],
  },
  {
    slug: "stop-a-slow-fetch-with-abortsignal",
    title: "Stop a slow fetch with AbortSignal",
    excerpt:
      "Give every request a time limit. This code calls an outside API, so the nightly check skips it.",
    ...omar,
    publishedAt: "2026-11-21T09:00:00Z",
    tags: ["fetch", "javascript"],
    blocks: [
      {
        type: "text",
        text: "By default `fetch` can wait a very long time for a slow server. `AbortSignal.timeout` ends the request after the number of milliseconds you choose.",
      },
      { type: "heading", id: "add-a-time-limit", text: "Add a time limit" },
      {
        type: "code",
        name: "fetch-with-limit",
        code: `const response = await fetch("https://api.github.com/zen", {
  signal: AbortSignal.timeout(3000),
});

console.log(await response.text());`,
        snippet: { status: "NOT_CHECKED", checkedAt: null },
      },
      {
        type: "text",
        text: "When the time is up, `fetch` throws an error with the name `TimeoutError`. Catch it and tell the user that the server is slow.",
      },
    ],
  },
  {
    slug: "write-a-debounce-function-you-understand",
    title: "Write a debounce function you understand",
    excerpt: "Build it from a timer and a closure, then use it to save text while someone types.",
    ...omar,
    publishedAt: "2026-11-14T09:00:00Z",
    tags: ["javascript", "closures"],
    blocks: [
      {
        type: "text",
        text: "A search box that sends a request on every key press sends far too many. Debounce waits until the typing stops and then runs your function once.",
      },
      { type: "heading", id: "build-it", text: "Build it" },
      {
        type: "text",
        text: "Each call cancels the timer from the call before it. Only the last call has a timer that survives, so only the last call runs.",
      },
      {
        type: "code",
        name: "debounce",
        code: `function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

const save = debounce((text) => console.log("Saved:", text), 50);
save("h");
save("he");
save("hello");`,
        output: "Saved: hello",
        snippet: { status: "WORKING", checkedAt: "2026-12-22T02:10:00Z" },
      },
      { type: "heading", id: "why-the-timer-survives", text: "Why the timer survives" },
      {
        type: "text",
        text: "The inner function keeps using `timer` after `debounce` has returned. That is a closure. Every debounced function gets its own `timer`, so two of them never cancel each other.",
      },
    ],
  },
];

export function getPost(slug: string): Post | undefined {
  return posts.find((post) => post.slug === slug);
}

/** One broken snippet makes the whole post Broken. */
export function postStatus(post: Post): { status: SnippetStatus; checkedAt: string | null } {
  const snippets = getSnippets(post);
  const shown =
    snippets.find((snippet) => snippet.status === "BROKEN") ??
    snippets.find((snippet) => snippet.status === "WORKING");
  return { status: shown?.status ?? "NOT_CHECKED", checkedAt: shown?.checkedAt ?? null };
}

/** Counts only checked snippets, such as "1 of 2 examples working". */
export function workingSummary(post: Post): string | null {
  const checked = getSnippets(post).filter((snippet) => snippet.status !== "NOT_CHECKED");
  if (checked.length === 0) return null;
  const working = checked.filter((snippet) => snippet.status === "WORKING").length;
  return `${working} of ${checked.length} ${checked.length === 1 ? "example" : "examples"} working`;
}

export function readingMinutes(post: Post): number {
  const words = post.blocks
    .map((block) => (block.type === "code" ? block.code : block.text))
    .join(" ")
    .split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

/** Writes the blocks in the Markdown format from section 8 of the build plan. */
export function toMarkdown(blocks: Block[]): string {
  return blocks
    .map((block) => {
      if (block.type === "heading") return `## ${block.text}`;
      if (block.type === "text") return block.text;
      const packages = block.packages ? ` packages=${block.packages.join(",")}` : "";
      const run = block.snippet ? ` run name=${block.name}${packages}` : "";
      const output = block.output
        ? `\n\n\`\`\`output for=${block.name}\n${block.output}\n\`\`\``
        : "";
      return `\`\`\`js${run}\n${block.code}\n\`\`\`${output}`;
    })
    .join("\n\n");
}

function getSnippets(post: Post) {
  return post.blocks.flatMap((block) =>
    block.type === "code" && block.snippet ? [block.snippet] : [],
  );
}
