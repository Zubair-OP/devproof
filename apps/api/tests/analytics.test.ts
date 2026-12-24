import type { AuthorAnalytics, EditablePost } from "@devproof/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { utcDay, visitorHash } from "../src/modules/analytics/visitor-hash.js";
import { createRequests } from "./helpers/requests.js";
import { startTestApp, type TestUser } from "./helpers/test-app.js";

const test = await startTestApp();
const { app, login, prisma } = test;
const { send, createDraft, publish } = createRequests(app);
let author: TestUser;
let post: EditablePost;

beforeAll(async () => {
  author = await login("AUTHOR");
  post = await publish(author);
});
afterAll(test.stop);

interface Visit {
  ip?: string;
  agent?: string;
  readSeconds?: number;
  maxScroll?: number;
}
const view = (postId: string, { ip = "203.0.113.1", agent = "Browser A", ...body }: Visit = {}) =>
  request(app)
    .post(`/api/v1/posts/${postId}/views`)
    .set({ "CF-Connecting-IP": ip, "User-Agent": agent })
    .send({ readSeconds: 0, maxScroll: 0, ...body });
const rows = (postId: string) => prisma.postView.findMany({ where: { postId } });
const analytics = async (user: TestUser, days = 30): Promise<AuthorAnalytics> => {
  const res = await send(user, "get", `/me/analytics?days=${days}`);
  expect(res.status).toBe(200);
  return res.body.analytics;
};
/** Views with exact numbers, on a day in the past. */
const addViews = (postId: string, daysAgo: number, views: [seconds: number, scroll: number][]) =>
  prisma.postView.createMany({
    data: views.map(([readSeconds, maxScroll], index) => ({
      postId,
      visitorHash: `visitor-${daysAgo}-${index}`,
      day: utcDay(new Date(), daysAgo),
      readSeconds,
      maxScroll,
    })),
  });

describe("counting views", () => {
  it("counts one view for many refreshes, also at the same moment", async () => {
    const { id } = await publish(author);
    const answers = await Promise.all(Array.from({ length: 10 }, () => view(id)));
    for (let refresh = 0; refresh < 5; refresh++) answers.push(await view(id));

    expect(new Set(answers.map(({ status }) => status))).toEqual(new Set([204]));
    expect(await rows(id)).toHaveLength(1);
  });

  it("counts another address, another browser and another post on their own", async () => {
    const { id } = await publish(author);
    const other = await publish(author);
    await view(id);
    await view(id, { ip: "203.0.113.2" });
    await view(id, { agent: "Browser B" });
    await view(other.id);
    expect(await rows(id)).toHaveLength(3);
    expect(await rows(other.id)).toHaveLength(1);
  });

  it("does not let a visitor choose the address with X-Forwarded-For", async () => {
    const { id } = await publish(author);
    for (const fake of ["1.1.1.1", "2.2.2.2"]) await view(id).set("X-Forwarded-For", fake);
    expect(await rows(id)).toHaveLength(1);
  });

  it("counts the same visitor again on the next day", async () => {
    const { id } = await publish(author);
    await view(id);
    await prisma.postView.updateMany({
      where: { postId: id },
      data: { day: utcDay(new Date(), 1) },
    });
    await view(id);
    expect(await rows(id)).toHaveLength(2);
  });

  it("keeps the longest read time and the furthest point", async () => {
    const { id } = await publish(author);
    await view(id, { readSeconds: 5, maxScroll: 80 });
    await view(id, { readSeconds: 40, maxScroll: 60 });
    await view(id);
    expect(await rows(id)).toMatchObject([{ readSeconds: 40, maxScroll: 80 }]);
  });

  it("stores a hash and not the address", async () => {
    const { id } = await publish(author);
    await view(id, { ip: "203.0.113.77", agent: "Browser C" });
    const text = JSON.stringify(await rows(id));
    expect(text).not.toContain("203.0.113.77");
    expect(text).not.toContain("Browser C");
  });

  it("answers 404 for a draft and an archived post", async () => {
    const draft = await createDraft(author);
    const archived = await publish(author);
    await send(author, "post", `/posts/${archived.id}/archive`);
    for (const { id } of [draft, archived]) {
      expect((await view(id)).status).toBe(404);
      expect(await rows(id)).toHaveLength(0);
    }
  });

  it.each([
    { readSeconds: -1 },
    { readSeconds: 3601 },
    { readSeconds: 1.5 },
    { maxScroll: 101 },
    { visitorHash: "mine" },
  ])("rejects %j", async (body) => {
    expect((await view(post.id, body)).status).toBe(400);
  });

  it("works without the secret, but counts nothing", async () => {
    const { id } = await publish(author);
    const env = { ...test.env, VISITOR_HASH_SECRET: undefined };
    const res = await request(createApp({ ...test, env }))
      .post(`/api/v1/posts/${id}/views`)
      .send({ readSeconds: 0, maxScroll: 0 });
    expect(res.status).toBe(204);
    expect(await rows(id)).toHaveLength(0);
  });
});

describe("visitorHash", () => {
  const visit = { day: utcDay(new Date()), postId: "p", ip: "203.0.113.1", userAgent: "A" };

  it("changes with the day, the post, the visitor and the secret", () => {
    const hashes = [
      visitorHash("s", visit),
      visitorHash("s", { ...visit, day: utcDay(new Date(), 1) }),
      visitorHash("s", { ...visit, postId: "q" }),
      visitorHash("s", { ...visit, ip: "203.0.113.2" }),
      visitorHash("s", { ...visit, userAgent: "B" }),
      visitorHash("t", visit),
    ];
    expect(new Set(hashes).size).toBe(6);
    expect(visitorHash("s", visit)).toBe(hashes[0]);
  });
});

describe("author analytics", () => {
  it("needs an author", async () => {
    expect((await send(null, "get", "/me/analytics")).status).toBe(401);
    expect((await send(await login(), "get", "/me/analytics")).status).toBe(403);
  });

  it("shows only the numbers of the author who asks", async () => {
    const [mine, other] = [await login("AUTHOR"), await login("AUTHOR")];
    const [myPost, otherPost] = [await publish(mine), await publish(other)];
    await addViews(myPost.id, 0, [[10, 100]]);
    await addViews(otherPost.id, 0, [
      [500, 10],
      [500, 10],
    ]);

    const result = await analytics(mine);
    expect(result).toMatchObject({ views: 1, averageReadSeconds: 10 });
    expect(result.topPosts.map(({ id }) => id)).toEqual([myPost.id]);
    expect((await analytics(other)).views).toBe(2);

    // Also an admin gets only the own numbers here, and an ID in the address changes nothing.
    expect((await analytics(await login("ADMIN"))).views).toBe(0);
    const res = await send(mine, "get", `/me/analytics?days=30&authorId=${other.id}`);
    expect(res.body.analytics.views).toBe(1);
  });

  it("adds up days, read time, stops and top posts", async () => {
    const user = await login("AUTHOR");
    const [small, big] = [await publish(user), await publish(user)];
    await addViews(small.id, 6, [[30, 94]]);
    await addViews(big.id, 0, [
      [0, 0],
      [20, 25],
      [100, 95],
    ]);
    // One day too old for 7 days.
    await addViews(small.id, 7, [[1000, 100]]);

    const week = await analytics(user, 7);
    expect(week.viewsByDay.map(({ views }) => views)).toEqual([1, 0, 0, 0, 0, 0, 3]);
    expect(week.viewsByDay.at(-1)?.day).toBe(new Date().toISOString().slice(0, 10));
    expect(week).toMatchObject({ views: 4, averageReadSeconds: 38 });
    expect(week.stops).toEqual([
      { from: 0, views: 1 },
      { from: 25, views: 1 },
      { from: 50, views: 0 },
      { from: 75, views: 1 },
      { from: 95, views: 1 },
    ]);
    expect(week.topPosts).toMatchObject([
      { id: big.id, views: 3, averageReadSeconds: 40, averageScroll: 40, isPublished: true },
      { id: small.id, views: 1 },
    ]);
    expect((await analytics(user, 30)).views).toBe(5);
    expect((await analytics(user, 30)).viewsByDay).toHaveLength(30);
  });

  it("answers without views, and rejects another period", async () => {
    const empty = await analytics(await login("AUTHOR"));
    expect(empty).toMatchObject({ views: 0, averageReadSeconds: null, topPosts: [] });
    expect((await send(author, "get", "/me/analytics?days=5")).status).toBe(400);
  });

  it("lists broken blocks of own published posts, with the title that readers see", async () => {
    const user = await login("AUTHOR");
    const draftContent = "```js run name=sum\nconsole.log(1);\n```";
    const live = await publish(user, { title: "Live title", draftContent });
    const archived = await publish(user, { draftContent });
    await publish(author, { draftContent });
    await prisma.snippet.updateMany({ data: { status: "BROKEN" } });
    await send(user, "post", `/posts/${archived.id}/archive`);
    await prisma.post.update({ where: { id: live.id }, data: { title: "Draft title" } });

    const { brokenPosts } = await analytics(user);
    expect(brokenPosts).toEqual([{ id: live.id, title: "Live title", snippets: ["sum"] }]);
  });
});
