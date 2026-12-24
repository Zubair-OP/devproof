import type { PostPage, SnippetStatus } from "@devproof/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequests } from "./helpers/requests.js";
import { startTestApp, type TestUser } from "./helpers/test-app.js";

const test = await startTestApp();
const { login, prisma } = test;
const { send, createDraft, publish } = createRequests(test.app);
let author: TestUser;

beforeAll(async () => {
  author = await login("AUTHOR");
});
afterAll(test.stop);

const query = (params: Record<string, string>) => `/search?${new URLSearchParams(params)}`;
async function search(q: string, filters: Record<string, string> = {}): Promise<string[]> {
  const res = await send(null, "get", query({ q, ...filters }));
  expect(res.status).toBe(200);
  return (res.body as PostPage).posts.map(({ title }) => title);
}

describe("what search can see", () => {
  it("never finds a draft, an archived post or an old version", async () => {
    await createDraft(author, { title: "Zebra draft", draftContent: "zebra" });
    const archived = await publish(author, { title: "Zebra archived", draftContent: "zebra" });
    await send(author, "post", `/posts/${archived.id}/archive`);
    const live = await publish(author, { title: "Live post", draftContent: "giraffe" });
    // The draft of a published post is a draft too.
    await send(author, "patch", `/posts/${live.id}`, { title: "Zebra", draftContent: "zebra" });

    expect(await search("zebra")).toEqual([]);
    expect(await search("giraffe")).toEqual(["Live post"]);

    await send(author, "post", `/posts/${live.id}/publish`, {});
    expect(await search("zebra")).toEqual(["Zebra"]);
    expect(await search("giraffe")).toEqual([]);
  });

  it("reads title, excerpt and content, and puts the title first", async () => {
    await publish(author, { title: "In content", draftContent: "All about falcon birds" });
    await publish(author, { title: "In excerpt", excerpt: "A falcon" });
    await publish(author, { title: "Falcon in title" });
    expect(await search("falcon")).toEqual(["Falcon in title", "In excerpt", "In content"]);
  });

  it("accepts the longest post with only different words", async () => {
    const words = Array.from({ length: 25_000 }, (_, index) =>
      String.fromCodePoint(0x4e00 + (index % 20_000), 0x4e00 + Math.floor(index / 20_000), 0x4e8c),
    );
    await publish(author, { title: "Very long", draftContent: words.join(" ").slice(0, 100_000) });
    expect(await search(words[24_000] ?? "")).toEqual(["Very long"]);
  });
});

describe("the words of a search", () => {
  beforeAll(async () => {
    await publish(author, { title: "Routing in Next.js", draftContent: "Testing useState hooks" });
    await publish(author, { title: "Routing in Express", draftContent: "Middleware" });
  });

  it.each(["next.js", "next js", "next-js", "NEXT", "useState", "tests", '"testing useState"'])(
    "finds the post with %s",
    async (q) => expect(await search(q)).toEqual(["Routing in Next.js"]),
  );

  it("needs all words, and leaves out a word with a minus", async () => {
    expect(await search("routing middleware")).toEqual(["Routing in Express"]);
    expect(await search("routing -express")).toEqual(["Routing in Next.js"]);
  });

  it.each(["'", '"', '\';DROP TABLE "Post";--', "a & | ! ( :*", "%", "\\", "the", "-", "$1"])(
    "answers %s without an error",
    async (q) => {
      expect(await search(q)).toBeInstanceOf(Array);
      expect(await prisma.post.count()).toBeGreaterThan(0);
    },
  );

  it.each([{ q: "" }, { q: "  " }, { q: "x".repeat(101) }, { q: "a\nb" }, {}])(
    "answers 400 for a bad search",
    async (params) =>
      expect((await send(null, "get", query(params as Record<string, string>))).status).toBe(400),
  );

  it.each(["x", "1", "1_x", "x_00000000-0000-4000-8000-000000000001", "Infinity_x"])(
    "answers 400 for the cursor %s",
    async (cursor) =>
      expect((await send(null, "get", query({ q: "routing", cursor }))).status).toBe(400),
  );
});

describe("filters and pages", () => {
  it("filters by tag", async () => {
    await publish(author, { title: "Otter one", tags: ["otter-a"] });
    await publish(author, { title: "Otter two", tags: ["otter-b"] });
    expect(await search("otter", { tag: "otter-a" })).toEqual(["Otter one"]);
    expect(await search("otter", { tag: "nothing" })).toEqual([]);
  });

  it("keeps only posts with a Working badge", async () => {
    const block = (name: string) => `\`\`\`js run name=${name}\nconsole.log(1);\n\`\`\``;
    const make = async (title: string, statuses: SnippetStatus[]) => {
      const names = statuses.map((_, index) => `block-${index}`);
      const { id } = await publish(author, {
        title: `Lynx ${title}`,
        draftContent: names.map(block).join("\n\n") || "No code",
      });
      for (const [index, status] of statuses.entries()) {
        await prisma.snippet.updateMany({
          where: { key: `block-${index}`, version: { postId: id } },
          data: { status },
        });
      }
    };
    await make("working", ["WORKING", "WORKING"]);
    await make("partly checked", ["WORKING", "NOT_CHECKED"]);
    await make("broken", ["WORKING", "BROKEN"]);
    await make("not checked", ["NOT_CHECKED"]);
    await make("no code", []);

    expect(await search("lynx")).toHaveLength(5);
    const found = await search("lynx", { working: "1" });
    expect(found.toSorted()).toEqual(["Lynx partly checked", "Lynx working"]);
  });

  it("goes through all pages without a gap", async () => {
    for (let index = 0; index < 45; index++) {
      // Different lengths give different ranks, and some are the same.
      await publish(author, {
        title: `Heron ${index}`,
        draftContent: "word ".repeat(1 + (index % 7)),
      });
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await send(null, "get", query({ q: "heron", ...(cursor && { cursor }) }));
      const page = res.body as PostPage;
      seen.push(...page.posts.map(({ title }) => title));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(45);
    expect(new Set(seen).size).toBe(45);
  });

  it("lists tags of published posts with their count", async () => {
    await createDraft(author, { tags: ["only-draft"] });
    await publish(author, { tags: ["badger"] });
    await publish(author, { tags: ["badger"] });
    const { tags } = (await send(null, "get", "/tags")).body;
    expect(tags).toContainEqual({ name: "badger", posts: 2 });
    expect(tags.map(({ name }: { name: string }) => name)).not.toContain("only-draft");
  });
});
