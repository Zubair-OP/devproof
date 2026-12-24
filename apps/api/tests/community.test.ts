import { randomUUID } from "node:crypto";
import type { CommentPage, EditablePost } from "@devproof/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRequests } from "./helpers/requests.js";
import { startTestApp, type TestUser } from "./helpers/test-app.js";

const test = await startTestApp();
const { login, prisma } = test;
const { send, createDraft, publish } = createRequests(test.app);
let author: TestUser;
let reader: TestUser;
let other: TestUser;
let admin: TestUser;
let banned: TestUser;
let post: EditablePost;
let draft: EditablePost;

beforeAll(async () => {
  author = await login("AUTHOR");
  reader = await login();
  other = await login();
  admin = await login("ADMIN");
  banned = await login("READER", true);
  post = await publish(author);
  draft = await createDraft(author);
});
afterAll(test.stop);

const addComment = async (body: string, parentId?: string, postId = post.id, user = reader) => {
  const res = await send(user, "post", `/posts/${postId}/comments`, { body, parentId });
  expect(res.status).toBe(201);
  return res.body.comment as { id: string };
};
const listComments = async (postId = post.id, cursor = ""): Promise<CommentPage> => {
  const res = await send(null, "get", `/posts/${postId}/comments${cursor && `?cursor=${cursor}`}`);
  expect(res.status).toBe(200);
  return res.body;
};

describe("who can use the routes", () => {
  const writes = [
    ["post", "/posts/POST/comments", { body: "Hi" }],
    ["put", "/posts/POST/like", undefined],
    ["delete", "/posts/POST/like", undefined],
    ["put", "/posts/POST/bookmark", undefined],
    ["delete", "/posts/POST/bookmark", undefined],
    ["patch", "/comments/COMMENT", { body: "Hi" }],
    ["delete", "/comments/COMMENT", undefined],
  ] as const;

  it.each([
    ...writes,
    ["post", "/reports", { reason: "SPAM" }] as const,
    ["get", "/me/bookmarks", undefined] as const,
  ])("%s %s needs a login", async (method, path, body) => {
    const comment = await addComment("Mine");
    const url = path.replace("POST", post.id).replace("COMMENT", comment.id);
    expect((await send(null, method, url, body)).status).toBe(401);
  });

  it.each(writes)("%s %s stops a banned user", async (method, path, body) => {
    const comment = await addComment("Mine");
    const url = path.replace("POST", post.id).replace("COMMENT", comment.id);
    const res = await send(banned, method, url, body);
    expect(res.body.error.code).toBe("ACCOUNT_BANNED");
  });

  it("answers 404 for a draft, also to its author", async () => {
    for (const user of [null, author]) {
      expect((await send(user, "get", `/posts/${draft.id}/comments`)).status).toBe(404);
      expect((await send(user, "get", `/posts/${draft.id}/reactions`)).status).toBe(404);
    }
    const body = { body: "Hi" };
    expect((await send(author, "post", `/posts/${draft.id}/comments`, body)).status).toBe(404);
    expect((await send(author, "put", `/posts/${draft.id}/like`)).status).toBe(404);
    expect((await send(author, "put", `/posts/${draft.id}/bookmark`)).status).toBe(404);
  });
});

describe("comments", () => {
  it("lists new threads first and old replies first", async () => {
    const { id } = await publish(author);
    const first = await addComment("First", undefined, id);
    await addComment("Second", undefined, id);
    await addComment("Reply 1", first.id, id, other);
    await addComment("Reply 2", first.id, id);

    const { threads, total, nextCursor } = await listComments(id);
    expect(threads.map(({ body }) => body)).toEqual(["Second", "First"]);
    expect(threads[1]?.replies.map(({ body }) => body)).toEqual(["Reply 1", "Reply 2"]);
    expect(threads[1]?.replies[0]?.author?.username).toBe(other.username);
    expect(threads[1]).toMatchObject({ isEdited: false });
    expect({ total, nextCursor }).toEqual({ total: 4, nextCursor: null });
  });

  it("goes through all pages without a gap", async () => {
    const { id } = await publish(author);
    // Many in the same moment, so the ID has to decide the order.
    const createdAt = new Date();
    await prisma.comment.createMany({
      data: Array.from({ length: 45 }, (_, index) => ({
        postId: id,
        authorId: reader.id,
        body: String(index),
        createdAt,
      })),
    });
    const seen: string[] = [];
    let cursor: string | null = "";
    while (cursor !== null) {
      const page: CommentPage = await listComments(id, cursor);
      seen.push(...page.threads.map(({ body }) => body));
      cursor = page.nextCursor;
    }
    expect(seen).toHaveLength(45);
    expect(new Set(seen).size).toBe(45);
  });

  it("allows only one level of replies, inside one post", async () => {
    const top = await addComment("Top");
    const reply = await addComment("Reply", top.id);
    const path = `/posts/${post.id}/comments`;
    const deeper = await send(reader, "post", path, { body: "Deeper", parentId: reply.id });
    expect(deeper.body.error.code).toBe("REPLY_TO_REPLY");

    const elsewhere = await publish(author);
    const wrongPost = await send(reader, "post", `/posts/${elsewhere.id}/comments`, {
      body: "Hi",
      parentId: top.id,
    });
    expect(wrongPost.status).toBe(404);
  });

  it("stops a thread at 100 replies", async () => {
    const top = await addComment("Popular");
    await prisma.comment.createMany({
      data: Array.from({ length: 100 }, () => ({
        postId: post.id,
        authorId: reader.id,
        parentId: top.id,
        body: "Reply",
      })),
    });
    const body = { body: "One more", parentId: top.id };
    const res = await send(reader, "post", `/posts/${post.id}/comments`, body);
    expect(res.body.error.code).toBe("THREAD_FULL");
  });

  it.each([{ body: " \n " }, { body: "x".repeat(2001) }, { body: "zero \0" }, { body: 5 }, {}])(
    "rejects a bad comment",
    async (body) =>
      expect((await send(reader, "post", `/posts/${post.id}/comments`, body)).status).toBe(400),
  );

  it("does not let the body set other fields", async () => {
    const body = { body: "Hi", authorId: other.id };
    expect((await send(reader, "post", `/posts/${post.id}/comments`, body)).status).toBe(400);
  });

  it("gives script text back as the same plain text", async () => {
    const { id } = await publish(author);
    const text = `<script>alert(1)</script> [x](javascript:alert(1))`;
    await addComment(text, undefined, id);
    const res = await send(null, "get", `/posts/${id}/comments`);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.body.threads[0].body).toBe(text);
  });

  it("lets only the writer edit", async () => {
    const { id } = await addComment("Before");
    for (const user of [other, author, admin]) {
      expect((await send(user, "patch", `/comments/${id}`, { body: "Hacked" })).status).toBe(403);
    }
    const res = await send(reader, "patch", `/comments/${id}`, { body: "After" });
    expect(res.body.comment).toMatchObject({ body: "After", isEdited: true });
  });

  it("lets the writer and an admin delete, and nobody else", async () => {
    const one = await addComment("One");
    const two = await addComment("Two");
    expect((await send(other, "delete", `/comments/${one.id}`)).status).toBe(403);
    expect((await send(author, "delete", `/comments/${one.id}`)).status).toBe(403);
    expect((await send(reader, "delete", `/comments/${one.id}`)).status).toBe(204);
    expect((await send(admin, "delete", `/comments/${two.id}`)).status).toBe(204);
    expect(await prisma.comment.count({ where: { id: { in: [one.id, two.id] } } })).toBe(0);
  });

  it("keeps a deleted comment with replies as an empty row, until the last reply goes", async () => {
    const { id } = await publish(author);
    const top = await addComment("My secret", undefined, id);
    const reply = await addComment("Reply", top.id, id, other);
    await send(reader, "delete", `/comments/${top.id}`);

    const { threads, total } = await listComments(id);
    expect(threads).toMatchObject([{ id: top.id, body: "", author: null, isEdited: false }]);
    expect(threads[0]?.replies).toHaveLength(1);
    expect(total).toBe(1);
    // The text is really gone, not only hidden.
    expect((await prisma.comment.findUnique({ where: { id: top.id } }))?.body).toBe("");

    // Nobody can edit it, delete it again or reply to it.
    expect((await send(reader, "patch", `/comments/${top.id}`, { body: "x" })).status).toBe(404);
    expect((await send(reader, "delete", `/comments/${top.id}`)).status).toBe(404);
    const late = { body: "Late", parentId: top.id };
    expect((await send(reader, "post", `/posts/${id}/comments`, late)).status).toBe(404);

    await send(other, "delete", `/comments/${reply.id}`);
    expect((await listComments(id)).threads).toEqual([]);
  });

  it("never loses a reply that is sent while the comment is deleted", async () => {
    for (let round = 0; round < 10; round++) {
      const top = await addComment("Top");
      const [reply] = await Promise.all([
        send(other, "post", `/posts/${post.id}/comments`, { body: "Reply", parentId: top.id }),
        send(reader, "delete", `/comments/${top.id}`),
      ]);
      expect([201, 404]).toContain(reply.status);
      const kept = await prisma.comment.count({ where: { parentId: top.id } });
      expect(kept).toBe(reply.status === 201 ? 1 : 0);
    }
  });
});

describe("likes and bookmarks", () => {
  it("makes one like from many calls at the same moment", async () => {
    const { id } = await publish(author);
    const answers = await Promise.all(
      Array.from({ length: 10 }, () => send(reader, "put", `/posts/${id}/like`)),
    );
    expect(answers.map(({ status }) => status)).toEqual(Array(10).fill(200));
    expect(await prisma.like.count({ where: { postId: id } })).toBe(1);
    expect(answers.at(-1)?.body.reactions).toMatchObject({ likeCount: 1, liked: true });
  });

  it("can remove a like twice", async () => {
    const { id } = await publish(author);
    await send(reader, "put", `/posts/${id}/like`);
    await send(other, "put", `/posts/${id}/like`);
    for (let call = 0; call < 2; call++) {
      const res = await send(reader, "delete", `/posts/${id}/like`);
      expect(res.body.reactions).toEqual({ likeCount: 1, liked: false, bookmarked: false });
    }
  });

  it("shows everyone the count, but only their own choice", async () => {
    const { id } = await publish(author);
    await send(reader, "put", `/posts/${id}/like`);
    await send(reader, "put", `/posts/${id}/bookmark`);
    const get = async (user: TestUser | null) =>
      (await send(user, "get", `/posts/${id}/reactions`)).body.reactions;
    expect(await get(reader)).toEqual({ likeCount: 1, liked: true, bookmarked: true });
    expect(await get(other)).toEqual({ likeCount: 1, liked: false, bookmarked: false });
    expect(await get(null)).toEqual({ likeCount: 1, liked: false, bookmarked: false });
  });

  it("lists own bookmarks, last saved first, without archived posts", async () => {
    const user = await login();
    const one = await publish(author);
    const two = await publish(author);
    for (const { id } of [one, one, two]) await send(user, "put", `/posts/${id}/bookmark`);

    const slugs = async (who = user) =>
      (await send(who, "get", "/me/bookmarks")).body.posts.map(
        ({ slug }: { slug: string }) => slug,
      );
    expect(await slugs()).toEqual([two.slug, one.slug]);
    expect(await slugs(other)).toEqual([]);

    await send(author, "post", `/posts/${two.id}/archive`);
    expect(await slugs()).toEqual([one.slug]);
    await send(user, "delete", `/posts/${one.id}/bookmark`);
    expect(await slugs()).toEqual([]);
  });

  it("goes through all pages of bookmarks", async () => {
    const user = await login();
    const source = await publish(author);
    const { publishedVersionId } = await prisma.post.findUniqueOrThrow({
      where: { id: source.id },
    });
    expect(publishedVersionId).not.toBeNull();
    const ids: string[] = [];
    for (let index = 0; index < 22; index++) ids.push((await publish(author)).id);
    const createdAt = new Date();
    await prisma.bookmark.createMany({
      data: ids.map((postId) => ({ postId, userId: user.id, createdAt })),
    });
    const first = (await send(user, "get", "/me/bookmarks")).body;
    const second = (await send(user, "get", `/me/bookmarks?cursor=${first.nextCursor}`)).body;
    const slugs = [...first.posts, ...second.posts].map(({ slug }: { slug: string }) => slug);
    expect(new Set(slugs).size).toBe(22);
    expect(second.nextCursor).toBeNull();
  });
});

describe("reports", () => {
  const report = (body: object, user: TestUser = reader) => send(user, "post", "/reports", body);

  it("saves one report for each user and target", async () => {
    const { id } = await publish(author);
    const body = { postId: id, reason: "OTHER", note: " Copied from my blog " };
    expect((await report(body)).status).toBe(204);
    expect((await report({ ...body, note: "Again" })).status).toBe(204);
    expect((await report({ postId: id, reason: "SPAM" }, other)).status).toBe(204);
    const rows = await prisma.report.findMany({ where: { postId: id }, orderBy: { note: "asc" } });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      reporterId: reader.id,
      reason: "OTHER",
      note: "Copied from my blog",
      status: "OPEN",
    });
  });

  it("saves a report of a comment", async () => {
    const { id } = await addComment("Buy now");
    expect((await report({ commentId: id, reason: "SPAM" }, other)).status).toBe(204);
    expect(await prisma.report.count({ where: { commentId: id } })).toBe(1);
  });

  it("answers the same 404 for a draft and for nothing", async () => {
    const hidden = await report({ postId: draft.id, reason: "SPAM" });
    const missing = await report({ postId: randomUUID(), reason: "SPAM" });
    expect(hidden.status).toBe(404);
    expect(hidden.body).toEqual(missing.body);
    expect((await report({ commentId: randomUUID(), reason: "SPAM" })).status).toBe(404);
  });

  it("needs one target and a known reason", async () => {
    const both = { postId: post.id, commentId: randomUUID(), reason: "SPAM" };
    for (const body of [both, { reason: "SPAM" }, { postId: post.id, reason: "BORING" }]) {
      expect((await report(body)).status).toBe(400);
    }
  });

  it("stops a banned user", async () => {
    expect((await report({ postId: post.id, reason: "SPAM" }, banned)).status).toBe(403);
  });
});

it("deletes everything together with the post", async () => {
  const { id } = await publish(author);
  const comment = await addComment("Hi", undefined, id);
  await addComment("Reply", comment.id, id);
  await send(reader, "put", `/posts/${id}/like`);
  await send(reader, "put", `/posts/${id}/bookmark`);
  await send(reader, "post", "/reports", { postId: id, reason: "SPAM" });
  expect((await send(author, "delete", `/posts/${id}`)).status).toBe(204);
  const where = { postId: id };
  expect(await prisma.comment.count({ where })).toBe(0);
  expect(await prisma.like.count({ where })).toBe(0);
  expect(await prisma.bookmark.count({ where })).toBe(0);
  expect(await prisma.report.count({ where })).toBe(0);
});
