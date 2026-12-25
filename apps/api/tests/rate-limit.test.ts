import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRateLimiter, LIMITS } from "../src/lib/rate-limiter.js";
import { networkOf } from "../src/lib/visitor.js";
import { createFakeRedis } from "./helpers/fake-redis.js";
import { createRequests } from "./helpers/requests.js";
import { startTestApp } from "./helpers/test-app.js";

const WEB_API_SECRET = "test-website-secret-with-32-letters";
const redis = createFakeRedis();
const test = await startTestApp({
  limiter: createRateLimiter(redis),
  values: { WEB_API_SECRET },
});
const { app, login, prisma } = test;
const { send, publish } = createRequests(app);

// Only the clock stands still, so a test never runs over the end of a minute.
const START = new Date("2026-12-25T10:00:10Z");
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  redis.isDown = false;
});
afterEach(() => vi.useRealTimers());
afterAll(test.stop);

const search = (ip: string, headers: Record<string, string> = {}) =>
  request(app)
    .get("/api/v1/search?q=node")
    .set({ "cf-connecting-ip": ip, ...headers });

/** Sends requests until one is stopped. Gives how many went through. */
async function countAllowed(sendOne: () => PromiseLike<{ status: number }>, limit: number) {
  for (let count = 0; count <= limit; count++) {
    if ((await sendOne()).status === 429) return count;
  }
  return Infinity;
}

describe("too many requests get 429", () => {
  it("search, for each visitor alone, until the next minute", async () => {
    expect(await countAllowed(() => search("203.0.113.1"), LIMITS.search.max)).toBe(60);

    const res = await search("203.0.113.1");
    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBe("50");
    expect(res.body).toEqual({
      error: { code: "TOO_MANY_REQUESTS", message: "That was too fast. Try again in 50 seconds." },
    });
    expect((await search("203.0.113.2")).status).toBe(200);

    vi.setSystemTime(START.getTime() + 49_500);
    expect((await search("203.0.113.1")).body.error.message).toBe(
      "That was too fast. Try again in 1 second.",
    );
    vi.setSystemTime(START.getTime() + 50_000);
    expect((await search("203.0.113.1")).status).toBe(200);
  });

  it("views, before the database is asked", async () => {
    const view = () =>
      send(null, "post", `/posts/${randomUUID()}/views`, { readSeconds: 0, maxScroll: 0 });
    expect(await countAllowed(view, LIMITS.view.max)).toBe(120);
  });

  it("every write of one account, also on routes without an own limit", async () => {
    const user = await login();
    const other = await login();
    const save = () => send(user, "patch", "/me", { bio: "Hello" });
    expect(await countAllowed(save, LIMITS.write.max)).toBe(90);
    expect((await send(user, "get", "/me")).status).toBe(200);
    expect((await send(other, "patch", "/me", { bio: "Hello" })).status).toBe(200);
  });

  it("comments and reports together", async () => {
    const post = await publish(await login("AUTHOR"));
    const reader = await login();
    await send(reader, "post", "/reports", { postId: post.id, reason: "SPAM", note: "" });
    const comment = () => send(reader, "post", `/posts/${post.id}/comments`, { body: "Hi" });
    expect(await countAllowed(comment, LIMITS.comment.max)).toBe(9);
    expect(await prisma.comment.count({ where: { postId: post.id } })).toBe(9);
  });

  it("uploads", async () => {
    const author = await login("AUTHOR");
    const sign = () => send(author, "post", "/uploads/sign", { contentType: "image/png", size: 9 });
    expect(await countAllowed(sign, LIMITS.upload.max)).toBe(30);
  });
});

describe("who the visitor is", () => {
  it("does not believe an address without the secret of the website", async () => {
    let number = 0;
    const lie = () =>
      search("203.0.113.9", {
        "x-forwarded-for": `198.51.100.${++number}`,
        "x-visitor-ip": `198.51.100.${number}`,
        "x-website-secret": "a-guess-that-is-32-letters-long!!",
      });
    expect(await countAllowed(lie, LIMITS.search.max)).toBe(60);
  });

  it("counts the visitors of the website one by one", async () => {
    // Both searches come from the same server of Vercel.
    const from = (visitor: string) =>
      search("192.0.2.1", { "x-visitor-ip": visitor, "x-website-secret": WEB_API_SECRET });
    expect(await countAllowed(() => from("198.51.100.7"), LIMITS.search.max)).toBe(60);
    expect((await from("198.51.100.8")).status).toBe(200);
  });

  it("never saves an address", async () => {
    await search("203.0.113.77");
    expect([...redis.values.keys()].join()).toContain("limit:search:");
    expect([...redis.values.keys()].join()).not.toContain("203.0.113");
  });

  it.each([
    ["203.0.113.1", "203.0.113.1"],
    ["::ffff:203.0.113.1", "::ffff:203.0.113.1"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:db8::6", "2001:db8:0:0"],
    ["::1", "0:0:0:0"],
    ["", ""],
  ])("the network of %s is %s", (ip, network) => {
    expect(networkOf(ip)).toBe(network);
  });
});

describe("without Redis", () => {
  it.each([
    ["never set up", () => null],
    ["down from the start", () => Object.assign(createFakeRedis(), { isDown: true })],
  ])("counts in memory when it is %s", async (_name, create) => {
    const limiter = createRateLimiter(create());
    const waits = [];
    for (let i = 0; i < 12; i++) waits.push(await limiter.take("comment", "sana"));
    expect(waits.filter((wait) => wait === 0)).toHaveLength(10);
  });

  it("goes on from the last number when it stops in the middle", async () => {
    const store = createFakeRedis();
    const limiter = createRateLimiter(store);
    for (let i = 0; i < 6; i++) await limiter.take("comment", "sana");
    store.isDown = true;
    const waits = [];
    for (let i = 0; i < 6; i++) waits.push(await limiter.take("comment", "sana"));
    expect(waits).toEqual([0, 0, 0, 0, 50, 50]);
  });

  it("spends no more commands on a visitor who is over the limit", async () => {
    const store = createFakeRedis();
    const limiter = createRateLimiter(store);
    for (let i = 0; i < 100; i++) await limiter.take("comment", "sana");
    expect(store.commands).toBe(10);
  });

  it("does not fill the memory", async () => {
    const limiter = createRateLimiter(null);
    for (let i = 0; i < 10_001; i++) await limiter.take("comment", `visitor-${i}`);
    for (let i = 0; i < 10; i++) await limiter.take("comment", "sana");
    expect(await limiter.take("comment", "sana")).toBe(50);
  });
});
