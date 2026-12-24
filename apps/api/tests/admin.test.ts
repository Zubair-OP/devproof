import { randomUUID } from "node:crypto";
import type { AdminPage, AdminPost, AdminReport, AdminUser } from "@devproof/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createRequests } from "./helpers/requests.js";
import { startTestApp, type TestUser } from "./helpers/test-app.js";

const test = await startTestApp();
const { login, prisma } = test;
const { send, createDraft, publish } = createRequests(test.app);
let admin: TestUser;
let author: TestUser;
let reader: TestUser;

beforeAll(async () => {
  author = await login("AUTHOR");
  reader = await login();
});
// Every test starts with exactly one admin.
beforeEach(async () => {
  await prisma.profile.updateMany({ where: { role: "ADMIN" }, data: { role: "READER" } });
  admin = await login("ADMIN");
});
afterAll(test.stop);

const list = async <Item>(path: string): Promise<AdminPage<Item>> => {
  const res = await send(admin, "get", `/admin/${path}`);
  expect(res.status).toBe(200);
  return res.body;
};
const changeUser = (id: string, body: object, as = admin) =>
  send(as, "patch", `/admin/users/${id}`, body);
const report = async (body: object) => {
  expect((await send(reader, "post", "/reports", { reason: "SPAM", ...body })).status).toBe(204);
};

describe("who can use the admin routes", () => {
  const id = randomUUID();
  const routes = [
    ["get", "/admin/users", undefined],
    ["patch", `/admin/users/${id}`, { role: "ADMIN" }],
    ["get", "/admin/posts", undefined],
    ["get", "/admin/comments", undefined],
    ["get", "/admin/reports", undefined],
    ["patch", `/admin/reports/${id}`, { status: "RESOLVED" }],
  ] as const;

  it.each(routes)("%s %s is only for admins", async (method, path, body) => {
    expect((await send(null, method, path, body)).status).toBe(401);
    for (const user of [reader, author, await login("ADMIN", true)]) {
      expect((await send(user, method, path, body)).status).toBe(403);
    }
    expect((await send(admin, method, path, body)).status).toBe(method === "get" ? 200 : 404);
  });

  it("answers 403 to others, also for a route or an ID that cannot exist", async () => {
    for (const path of ["/admin", "/admin/nothing"]) {
      expect((await send(reader, "get", path)).status).toBe(403);
    }
    expect((await send(reader, "patch", "/admin/users/wrong", {})).status).toBe(403);
  });
});

describe("users", () => {
  it("finds a user by name, with counts and without the email", async () => {
    await publish(author);
    await createDraft(author);
    const { items } = await list<AdminUser>(`users?q=${author.username.toUpperCase()}`);
    expect(items).toMatchObject([{ id: author.id, role: "AUTHOR", publishedPosts: 1 }]);
    expect(JSON.stringify(items)).not.toContain("@");
  });

  it("treats % and _ as normal text", async () => {
    expect((await list("users?q=%25")).items).toHaveLength(0);
    expect((await list("users?q=_")).items).toHaveLength(0);
  });

  it("goes through all pages without a gap", async () => {
    const createdAt = new Date();
    await prisma.profile.createMany({
      data: Array.from({ length: 45 }, (_, index) => ({
        id: randomUUID(),
        username: `many-${index}`,
        displayName: "Many",
        createdAt,
      })),
    });
    const seen: string[] = [];
    let cursor: string | null = "";
    while (cursor !== null) {
      const page: AdminPage<AdminUser> = await list(
        `users?q=many-${cursor && `&cursor=${cursor}`}`,
      );
      seen.push(...page.items.map(({ id }) => id));
      cursor = page.nextCursor;
    }
    expect(seen).toHaveLength(45);
    expect(new Set(seen).size).toBe(45);
  });

  it("changes a role, and it works on the next request", async () => {
    const user = await login();
    expect((await send(user, "post", "/posts")).status).toBe(403);
    expect((await changeUser(user.id, { role: "AUTHOR" })).body.user.role).toBe("AUTHOR");
    expect((await send(user, "post", "/posts")).status).toBe(201);
  });

  it("bans a user and lifts the ban", async () => {
    const user = await login("AUTHOR");
    expect((await changeUser(user.id, { isBanned: true })).body.user).toMatchObject({
      isBanned: true,
      role: "AUTHOR",
    });
    expect((await send(user, "post", "/posts")).body.error.code).toBe("ACCOUNT_BANNED");
    await changeUser(user.id, { isBanned: false });
    expect((await send(user, "post", "/posts")).status).toBe(201);
  });

  it("does not make a banned user an admin", async () => {
    const user = await login("READER", true);
    expect((await changeUser(user.id, { role: "ADMIN" })).body.error.code).toBe("USER_BANNED");
  });

  it.each([{}, { role: "OWNER" }, { role: "ADMIN", isBanned: false }, { username: "x" }])(
    "rejects %j",
    async (body) => {
      expect((await changeUser(reader.id, body)).status).toBe(400);
    },
  );
});

describe("the last admin", () => {
  const isAdmin = async (id: string) =>
    (await prisma.profile.count({ where: { id, role: "ADMIN", isBanned: false } })) === 1;

  it.each([{ role: "READER" }, { role: "AUTHOR" }, { isBanned: true }])(
    "cannot be changed with %j",
    async (change) => {
      const res = await changeUser(admin.id, change);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("LAST_ADMIN");
      expect(await isAdmin(admin.id)).toBe(true);
    },
  );

  it("does not count a banned admin as another admin", async () => {
    await login("ADMIN", true);
    expect((await changeUser(admin.id, { role: "READER" })).body.error.code).toBe("LAST_ADMIN");
  });

  it("can leave when there is another admin", async () => {
    const second = await login("ADMIN");
    expect((await changeUser(admin.id, { role: "READER" })).status).toBe(200);
    expect(await isAdmin(second.id)).toBe(true);
    expect((await send(admin, "get", "/admin/users")).status).toBe(403);
  });

  it("stays when two admins remove each other at the same moment", async () => {
    for (let round = 0; round < 10; round++) {
      await prisma.profile.updateMany({ where: { role: "ADMIN" }, data: { role: "READER" } });
      const [one, two] = [await login("ADMIN"), await login("ADMIN")];
      await Promise.all([
        changeUser(two.id, { role: "READER" }, one),
        changeUser(one.id, { isBanned: true }, two),
      ]);
      expect(await prisma.profile.count({ where: { role: "ADMIN", isBanned: false } })).toBe(1);
    }
  });
});

describe("posts and comments", () => {
  it("lists published and archived posts, but no draft and no draft title", async () => {
    const title = `Moderated ${randomUUID()}`;
    const live = await publish(author, { title });
    const archived = await publish(author, { title: `${title} old` });
    await createDraft(author, { title: `${title} secret` });
    await send(author, "patch", `/posts/${live.id}`, { title: "Secret", draftContent: "Secret" });

    const res = await send(admin, "post", `/posts/${archived.id}/archive`);
    expect(res.status).toBe(204);
    expect(res.text).toBe("");

    const { items } = await list<AdminPost>(`posts?q=${encodeURIComponent(title)}`);
    expect(items).toMatchObject([
      { id: archived.id, title: `${title} old`, status: "ARCHIVED" },
      { id: live.id, title, status: "PUBLISHED", author: { username: author.username } },
    ]);
    expect((await send(admin, "delete", `/posts/${live.id}`)).status).toBe(204);
    expect((await list(`posts?q=${encodeURIComponent(title)}`)).items).toHaveLength(1);
  });

  it("finds a comment and deletes it", async () => {
    const post = await publish(author, { title: "Commented" });
    const body = `Buy this ${randomUUID()}`;
    const { body: created } = await send(reader, "post", `/posts/${post.id}/comments`, { body });
    const path = `comments?q=${encodeURIComponent(body)}`;
    expect((await list(path)).items).toMatchObject([
      { body, author: { username: reader.username }, post: { title: "Commented" } },
    ]);
    expect((await send(admin, "delete", `/comments/${created.comment.id}`)).status).toBe(204);
    expect((await list(path)).items).toHaveLength(0);
  });
});

describe("reports", () => {
  it("shows what was reported, and moves a report between the lists", async () => {
    await prisma.report.deleteMany();
    const post = await publish(author, { title: "Reported" });
    await report({ postId: post.id, note: "Look here" });

    const [item] = (await list<AdminReport>("reports")).items;
    expect(item).toMatchObject({
      reason: "SPAM",
      note: "Look here",
      status: "OPEN",
      reporter: { username: reader.username },
      post: { id: post.id, title: "Reported" },
      comment: null,
    });

    for (const status of ["RESOLVED", "DISMISSED", "OPEN"]) {
      const res = await send(admin, "patch", `/admin/reports/${item?.id}`, { status });
      expect(res.status).toBe(204);
      expect((await list(`reports?status=${status}`)).items).toHaveLength(1);
    }
    expect((await list("reports?status=RESOLVED")).items).toHaveLength(0);
    const wrong = await send(admin, "patch", `/admin/reports/${item?.id}`, { status: "GONE" });
    expect(wrong.status).toBe(400);
  });

  it("keeps a report about a deleted comment that has replies, without its text", async () => {
    await prisma.report.deleteMany();
    const post = await publish(author);
    const path = `/posts/${post.id}/comments`;
    const { body } = await send(reader, "post", path, { body: "Rude words" });
    await send(author, "post", path, { body: "Please stop", parentId: body.comment.id });
    await report({ commentId: body.comment.id });
    await send(admin, "delete", `/comments/${body.comment.id}`);

    const [item] = (await list<AdminReport>("reports")).items;
    expect(item).toMatchObject({ post: null, comment: { body: null } });
  });
});
