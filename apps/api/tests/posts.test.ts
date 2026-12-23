import { randomUUID } from "node:crypto";
import type { EditablePost, PublicPostSummary } from "@devproof/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestApp, type TestUser } from "./helpers/test-app.js";

const test = await startTestApp();
const { app, login, prisma } = test;
let author: TestUser;

beforeAll(async () => {
  author = await login("AUTHOR");
});
afterAll(test.stop);

type Method = "get" | "post" | "patch" | "delete";
/** Sends a request as a user, or as a visitor when user is null. */
function send(user: TestUser | null, method: Method, path: string, body?: object) {
  const req = request(app)
    [method](`/api/v1${path}`)
    .set(user?.headers ?? {});
  return body ? req.send(body) : req;
}

async function createPost(draft: object = {}, user = author): Promise<EditablePost> {
  const { body } = await send(user, "post", "/posts");
  const res = await send(user, "patch", `/posts/${body.post.id}`, {
    title: `Post ${randomUUID()}`,
    draftContent: "Hello",
    ...draft,
  });
  expect(res.status).toBe(200);
  return res.body.post;
}
const publish = (id: string, body: object = {}, user = author) =>
  send(user, "post", `/posts/${id}/publish`, body);
async function createPublished(draft: object = {}): Promise<EditablePost> {
  const res = await publish((await createPost(draft)).id);
  expect(res.status).toBe(200);
  return res.body.post;
}

describe("who can use the author routes", () => {
  // Every write route, with a valid body. "ID" is replaced with a post of the author.
  const ownerRoutes = [
    ["patch", "/posts/ID", { title: "Changed" }],
    ["post", "/posts/ID/publish", {}],
  ] as const;
  const ownerOrAdminRoutes = [
    ["post", "/posts/ID/archive", undefined],
    ["delete", "/posts/ID", undefined],
  ] as const;
  const authorRoutes = [
    ["post", "/posts", undefined],
    ["get", "/me/posts", undefined],
    ["get", "/me/posts/ID", undefined],
    ["post", "/uploads/sign", { contentType: "image/png", size: 10 }],
  ] as const;
  const writeRoutes = [...ownerRoutes, ...ownerOrAdminRoutes];

  it.each([...authorRoutes, ...writeRoutes])("%s %s needs a login", async (method, path, body) => {
    const { id } = await createPublished();
    expect((await send(null, method, path.replace("ID", id), body)).status).toBe(401);
  });

  it.each([...authorRoutes, ...writeRoutes])(
    "%s %s gives a Reader 403",
    async (method, path, body) => {
      const { id } = await createPublished();
      const res = await send(await login("READER"), method, path.replace("ID", id), body);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
    },
  );

  it.each(writeRoutes)("%s %s gives another author 403", async (method, path, body) => {
    const post = await createPublished();
    const before = await prisma.post.findUniqueOrThrow({ where: { id: post.id } });
    const res = await send(await login("AUTHOR"), method, path.replace("ID", post.id), body);
    expect(res.status).toBe(403);
    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toEqual(before);
  });

  it.each(ownerRoutes)("%s %s gives an admin 403", async (method, path, body) => {
    const { id } = await createPublished();
    const res = await send(await login("ADMIN"), method, path.replace("ID", id), body);
    expect(res.status).toBe(403);
  });

  it.each(ownerOrAdminRoutes)("%s %s works for the owner and an admin", async (method, path) => {
    for (const user of [author, await login("ADMIN")]) {
      const { id } = await createPublished();
      const res = await send(user, method, path.replace("ID", id));
      expect(res.status).toBe(method === "delete" ? 204 : 200);
    }
  });

  it.each(writeRoutes)("%s %s gives 404 for a missing post", async (method, path, body) => {
    const res = await send(author, method, path.replace("ID", randomUUID()), body);
    expect(res.status).toBe(404);
  });

  it.each(writeRoutes)("%s %s gives 400 for a bad ID", async (method, path, body) => {
    expect((await send(author, method, path.replace("ID", "1"), body)).status).toBe(400);
  });

  it("stops a banned author from writing", async () => {
    const banned = await login("AUTHOR", true);
    const res = await send(banned, "post", "/posts");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_BANNED");
  });
});

describe("drafts", () => {
  it("starts empty and keeps every saved field", async () => {
    const created = await send(author, "post", "/posts");
    expect(created.status).toBe(201);
    expect(created.body.post).toMatchObject({ title: "", draftContent: "", status: "DRAFT" });

    const { id } = created.body.post;
    const draft = {
      title: "My title",
      excerpt: "Short",
      draftContent: "# Hi\n\n<b>raw</b>",
      tags: ["node", "zod"],
    };
    await send(author, "patch", `/posts/${id}`, draft);
    // A second save of one field must leave the others alone.
    await send(author, "patch", `/posts/${id}`, { title: "New title" });

    const { body } = await send(author, "get", `/me/posts/${id}`);
    expect(body.post).toMatchObject({ ...draft, title: "New title", publishedVersion: null });
  });

  it("does not show a draft to another author, an admin or the public", async () => {
    const post = await createPost();
    for (const user of [await login("AUTHOR"), await login("ADMIN")]) {
      expect((await send(user, "get", `/me/posts/${post.id}`)).status).toBe(404);
    }
    const others = await send(await login("AUTHOR"), "get", "/me/posts");
    expect(others.body.posts).toEqual([]);
    expect((await send(null, "get", `/posts/${post.slug}`)).status).toBe(404);
    expect((await send(null, "get", `/posts/${post.id}/versions`)).status).toBe(404);
  });

  it.each([
    { status: "PUBLISHED" },
    { authorId: randomUUID() },
    { slug: "mine" },
    { title: "x".repeat(151) },
    { coverImageUrl: "https://tracker.test/a.png" },
  ])("rejects a save with %o", async (body) => {
    const post = await createPost();
    expect((await send(author, "patch", `/posts/${post.id}`, body)).status).toBe(400);
    const { body: after } = await send(author, "get", `/me/posts/${post.id}`);
    expect(after.post).toEqual(post);
  });

  it("lists own posts in pages, last edited first", async () => {
    const user = await login("AUTHOR");
    for (let i = 0; i < 22; i++) await send(user, "post", "/posts");
    const first = (await send(user, "get", "/me/posts")).body;
    const second = (await send(user, "get", `/me/posts?cursor=${first.nextCursor}`)).body;
    expect([first.posts.length, second.posts.length]).toEqual([20, 2]);
    expect(second.nextCursor).toBeNull();
    const all = [...first.posts, ...second.posts] as EditablePost[];
    expect(new Set(all.map((post) => post.id)).size).toBe(22);
    const times = all.map((post) => post.updatedAt);
    expect(times).toEqual(times.toSorted().toReversed());
  });
});

describe("publishing", () => {
  it("keeps the public post the same until the next publish", async () => {
    const image = (name: string) =>
      `${test.env.SUPABASE_URL}/storage/v1/object/public/post-images/${author.id}/${name}.png`;
    const post = await createPublished({
      title: "First title",
      excerpt: "First",
      draftContent: "First text",
      tags: ["first"],
      coverImageUrl: image("first"),
    });
    const readPublic = async () => (await send(null, "get", `/posts/${post.slug}`)).body.post;
    const before = await readPublic();
    expect(before).toMatchObject({
      title: "First title",
      excerpt: "First",
      content: "First text",
      tags: ["first"],
      coverImageUrl: image("first"),
      version: 1,
      author: { username: author.username },
    });

    await send(author, "patch", `/posts/${post.id}`, {
      title: "Second title",
      excerpt: "Second",
      draftContent: "Second text",
      tags: ["second"],
      coverImageUrl: image("second"),
    });
    expect(await readPublic()).toEqual(before);

    await publish(post.id, { changeNote: "Better text" });
    expect(await readPublic()).toMatchObject({
      title: "Second title",
      excerpt: "Second",
      content: "Second text",
      tags: ["second"],
      coverImageUrl: image("second"),
      version: 2,
      slug: before.slug,
      publishedAt: before.publishedAt,
    });
  });

  it("saves the runnable blocks of each version", async () => {
    const code = (value: number) =>
      `\`\`\`js run name=a packages=zod\nconsole.log(${value});\n\`\`\`\n\n\`\`\`output for=a\n${value}\n\`\`\``;
    const post = await createPublished({ draftContent: code(1) });
    await send(author, "patch", `/posts/${post.id}`, { draftContent: code(2) });
    await publish(post.id);

    const versions = await prisma.postVersion.findMany({
      where: { postId: post.id },
      include: { snippets: true },
      orderBy: { number: "asc" },
    });
    expect(versions.map((version) => version.snippets)).toMatchObject([
      [{ key: "a", code: "console.log(1);", expectedOutput: "1", packages: ["zod"] }],
      [{ key: "a", code: "console.log(2);", expectedOutput: "2", status: "NOT_CHECKED" }],
    ]);
  });

  it.each([
    ["no title", { title: "" }, "TITLE_MISSING"],
    ["no text", { draftContent: " \n" }, "CONTENT_MISSING"],
    ["a bad runnable block", { draftContent: "```js run\n1\n```" }, "INVALID_SNIPPET"],
  ])("rejects a post with %s and changes nothing", async (_name, draft, code) => {
    const post = await createPost(draft);
    const res = await publish(post.id);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(code);
    expect((await send(author, "get", `/me/posts/${post.id}`)).body.post).toEqual(post);
    expect(await prisma.postVersion.count({ where: { postId: post.id } })).toBe(0);
  });

  it("undoes everything when the last step fails", async () => {
    const post = await createPost({ title: `Taken ${randomUUID()}`, tags: ["undo-test"] });
    // This trigger breaks the update of the post, after the version and tags were written.
    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION fail_publish() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'test failure'; END $$`);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER fail_publish BEFORE UPDATE ON "Post" FOR EACH ROW
      WHEN (NEW.id = '${post.id}' AND NEW.status = 'PUBLISHED') EXECUTE FUNCTION fail_publish()`);

    expect((await publish(post.id)).status).toBe(500);
    expect(await prisma.postVersion.count({ where: { postId: post.id } })).toBe(0);
    expect(await prisma.tag.count({ where: { name: "undo-test" } })).toBe(0);
  });

  it("makes one version from many clicks at the same time", async () => {
    const post = await createPost();
    const results = await Promise.all(Array.from({ length: 5 }, () => publish(post.id)));
    expect(results.map((res) => res.status).toSorted()).toEqual([200, 409, 409, 409, 409]);
    expect(await prisma.postVersion.count({ where: { postId: post.id } })).toBe(1);
  });

  it("gives posts with the same title different slugs, also at the same time", async () => {
    const title = `Same Títle ${randomUUID().slice(0, 8)}`;
    const posts = [];
    for (let i = 0; i < 4; i++) posts.push(await createPost({ title, tags: ["b", "a", `t${i}`] }));
    const results = await Promise.all(posts.map((post) => publish(post.id)));
    expect(results.map((res) => res.status)).toEqual([200, 200, 200, 200]);
    const slugs = results.map((res) => res.body.post.slug as string);
    expect(new Set(slugs).size).toBe(4);
    expect(slugs).toContain(title.toLowerCase().replaceAll(" ", "-").replace("í", "i"));
  });

  it("makes a slug for a title in another script", async () => {
    expect((await createPublished({ title: "جاوا اسکرپٹ" })).slug).toMatch(/^post-[0-9a-f]{6}$/);
  });
});

describe("archive and delete", () => {
  it("hides an archived post and brings it back with the same link", async () => {
    const post = await createPublished();
    expect((await send(author, "post", `/posts/${post.id}/archive`)).body.post.status).toBe(
      "ARCHIVED",
    );
    expect((await send(null, "get", `/posts/${post.slug}`)).status).toBe(404);
    expect((await send(null, "get", `/posts/${post.id}/versions`)).status).toBe(404);
    expect((await send(null, "get", `/posts/${post.id}/versions/1`)).status).toBe(404);
    expect((await send(author, "get", `/posts/${post.id}/versions`)).status).toBe(200);

    await publish(post.id);
    expect((await send(null, "get", `/posts/${post.slug}`)).status).toBe(200);
  });

  it("does not archive a draft", async () => {
    const post = await createPost();
    expect((await send(author, "post", `/posts/${post.id}/archive`)).status).toBe(409);
  });

  it("deletes a post with its versions and snippets", async () => {
    const post = await createPublished({ draftContent: "```js run name=a\n1\n```", tags: ["x"] });
    expect((await send(author, "delete", `/posts/${post.id}`)).status).toBe(204);
    expect(await prisma.postVersion.count({ where: { postId: post.id } })).toBe(0);
    expect((await send(null, "get", `/posts/${post.slug}`)).status).toBe(404);
  });
});

describe("versions", () => {
  it("shows the versions of a published post to everyone, newest first", async () => {
    const post = await createPublished({ draftContent: "One" });
    await send(author, "patch", `/posts/${post.id}`, { draftContent: "Two" });
    await publish(post.id, { changeNote: "Second try" });

    const list = await send(null, "get", `/posts/${post.id}/versions`);
    expect(list.body).toMatchObject({
      versions: [{ number: 2, changeNote: "Second try" }, { number: 1 }],
      nextCursor: null,
    });
    const older = await send(null, "get", `/posts/${post.id}/versions?cursor=2`);
    expect(older.body.versions).toHaveLength(1);
    const first = await send(null, "get", `/posts/${post.id}/versions/1`);
    expect(first.body.version).toMatchObject({ number: 1, content: "One" });
  });

  it("checks the version number", async () => {
    const { id } = await createPublished();
    const status = async (end: string) => (await send(null, "get", `/posts/${id}/${end}`)).status;
    expect(await status("versions/9")).toBe(404);
    expect(await status("versions/abc")).toBe(400);
    expect(await status("versions/99999999999")).toBe(400);
    expect(await status("versions?cursor=x")).toBe(400);
  });
});

describe("POST /uploads/sign", () => {
  const sign = (body: object) => send(author, "post", "/uploads/sign", body);

  it("gives a link to a new path in the author's own folder", async () => {
    const res = await sign({ contentType: "image/webp", size: 5 * 1024 * 1024 });
    expect(res.status).toBe(201);
    expect(res.body.uploadUrl).toContain("?token=test-token");
    expect(res.body.publicUrl).toMatch(
      new RegExp(`/object/public/post-images/${author.id}/[0-9a-f-]{36}\\.webp$`),
    );
    // The secret key must never reach the browser.
    expect(JSON.stringify(res.body)).not.toContain("sb_secret");

    const post = await createPost({ coverImageUrl: res.body.publicUrl });
    expect(post.coverImageUrl).toBe(res.body.publicUrl);
  });

  it.each([
    { contentType: "image/svg+xml", size: 10 },
    { contentType: "image/gif", size: 10 },
    { contentType: "image/png", size: 5 * 1024 * 1024 + 1 },
    { contentType: "image/png", size: 10, path: "../other/file.png" },
  ])("rejects %o", async (body) => {
    expect((await sign(body)).status).toBe(400);
  });
});

describe("the public post list", () => {
  type Page = { posts: PublicPostSummary[]; nextCursor: string | null };
  const list = async (query: string): Promise<Page> =>
    (await send(null, "get", `/posts?${query}`)).body;
  const titles = (page: Page) => page.posts.map((post) => post.title);

  it("shows only the published values, newest first", async () => {
    const user = await login("AUTHOR");
    const make = async (title: string, draftContent: string) => {
      const post = await createPost(
        { title, draftContent, excerpt: "Short", tags: ["b", "a"] },
        user,
      );
      return publish(post.id, {}, user);
    };
    await createPost({ title: "Only a draft" }, user);
    const hidden = (await make("Archived", "Text")).body.post;
    await send(user, "post", `/posts/${hidden.id}/archive`);
    const first = (await make("First", "word ".repeat(1000))).body.post;
    await make("Second", "```js run name=a\n1\n```");
    await send(user, "patch", `/posts/${first.id}`, { title: "Changed draft" });

    const page = await list(`author=${user.username}`);
    expect(titles(page)).toEqual(["Second", "First"]);
    expect(page.nextCursor).toBeNull();
    expect(page.posts[0]?.check).toEqual({ status: "NOT_CHECKED", checkedAt: null });
    expect(page.posts[1]).toEqual({
      slug: first.slug,
      title: "First",
      excerpt: "Short",
      publishedAt: first.publishedAt,
      updatedAt: expect.any(String),
      tags: ["a", "b"],
      author: { username: user.username, displayName: "Test User", bio: null, avatarUrl: null },
      readingMinutes: 5,
      check: null,
    });
  });

  it("filters by tag and author together", async () => {
    const tag = `tag-${randomUUID().slice(0, 8)}`;
    const other = await login("AUTHOR");
    await createPublished({ title: "Mine", tags: [tag] });
    await createPublished({ title: "No tag" });
    await publish((await createPost({ title: "Other", tags: [tag] }, other)).id, {}, other);

    expect(titles(await list(`tag=${tag}`))).toEqual(["Other", "Mine"]);
    expect(titles(await list(`tag=${tag}&author=${author.username}`))).toEqual(["Mine"]);
    expect(titles(await list("tag=no-such-tag"))).toEqual([]);
  });

  it("gives pages, also when the last post of a page is deleted in between", async () => {
    const user = await login("AUTHOR");
    const ids: string[] = [];
    for (let i = 0; i < 22; i++) {
      const { id } = await createPost({ title: `Post ${i}` }, user);
      await publish(id, {}, user);
      ids.push(id);
    }
    const first = await list(`author=${user.username}`);
    expect(first.posts).toHaveLength(20);
    // The last post of the first page.
    expect(first.nextCursor).toContain(ids[2]);
    await send(user, "delete", `/posts/${ids[2]}`);
    const second = await list(`author=${user.username}&cursor=${first.nextCursor}`);
    expect(titles(second)).toEqual(["Post 1", "Post 0"]);
    expect(second.nextCursor).toBeNull();
  });

  it.each([
    "cursor=x",
    "cursor=x_y",
    `cursor=${randomUUID()}`,
    "tag=Not a tag",
    "author=a",
    "tag=a&tag=b",
  ])("gives 400 for %s", async (query) => {
    expect((await send(null, "get", `/posts?${query}`)).status).toBe(400);
  });
});

describe("GET /profiles/:username", () => {
  it("shows only the public fields", async () => {
    const res = await send(null, "get", `/profiles/${author.username}`);
    expect(res.status).toBe(200);
    expect(res.body.profile).toEqual({
      username: author.username,
      displayName: "Test User",
      bio: null,
      avatarUrl: null,
    });
  });
});

it.each(["/posts/no-such-post", "/profiles/no-such-user", "/posts/%00", "/profiles/%00"])(
  "gives 404 for %s",
  async (path) => {
    expect((await send(null, "get", path)).status).toBe(404);
  },
);

it("does not publish Markdown that is too slow to show", async () => {
  const res = await publish((await createPost({ draftContent: "[a]".repeat(30_000) })).id);
  expect(res.status).toBe(400);
  expect(res.body.error.message).toMatch(/^Line 1: There are too many links/);
});
