import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createPublicCache } from "../src/lib/public-cache.js";
import { createFakeRedis } from "./helpers/fake-redis.js";
import { createRequests } from "./helpers/requests.js";
import { startTestApp, VERIFIER_SECRET, type TestUser } from "./helpers/test-app.js";

const WEB_API_SECRET = "test-website-secret-with-32-letters";

/** Stands in for the website, and writes down who asks it to clear its cache. */
const calls: string[] = [];
let websiteStatus = 204;
const website = createServer((req, res) => {
  calls.push(`${req.method} ${req.url} ${req.headers.authorization}`);
  res.writeHead(websiteStatus).end();
});
await new Promise<void>((resolve) => website.listen(0, "127.0.0.1", resolve));

const redis = createFakeRedis();
const test = await startTestApp({
  redis,
  values: {
    WEB_API_SECRET,
    WEB_ORIGIN: `http://127.0.0.1:${(website.address() as AddressInfo).port}`,
  },
});
const { app, login, prisma } = test;
const { send, publish } = createRequests(app);

beforeEach(() => {
  redis.isDown = false;
  websiteStatus = 204;
});
afterAll(async () => {
  await test.stop();
  website.close();
});

const readTitles = async () => {
  const { body } = await send(null, "get", "/posts");
  return (body.posts as { title: string }[]).map(({ title }) => title);
};
const readPost = (slug: string) => send(null, "get", `/posts/${slug}`);

/** Changes the database behind the back of the app, so an answer from the cache stays old. */
const changeQuietly = (postId: string, title: string) =>
  prisma.postVersion.updateMany({ where: { postId }, data: { title } });

const edit = async (author: TestUser, id: string, title: string) => {
  await send(author, "patch", `/posts/${id}`, { title });
  return send(author, "post", `/posts/${id}/publish`, {});
};

describe("the public list and post pages", () => {
  it("come from the cache until something changes", async () => {
    const author = await login("AUTHOR");
    const post = await publish(author, { title: "First" });
    expect(await readTitles()).toContain("First");
    expect((await readPost(post.slug)).body.post.title).toBe("First");

    await changeQuietly(post.id, "Hidden change");
    expect(await readTitles()).toContain("First");
    expect((await readPost(post.slug)).body.post.title).toBe("First");

    await edit(author, post.id, "Second");
    expect(await readTitles()).toContain("Second");
    expect((await readPost(post.slug)).body.post.title).toBe("Second");
  });

  it("are gone right after archive and delete", async () => {
    const author = await login("AUTHOR");
    for (const [method, path] of [
      ["post", "/archive"],
      ["delete", ""],
    ] as const) {
      const post = await publish(author, { title: `Gone by ${method}` });
      expect((await readPost(post.slug)).status).toBe(200);
      await send(author, method, `/posts/${post.id}${path}`);
      expect((await readPost(post.slug)).status).toBe(404);
      expect(await readTitles()).not.toContain(`Gone by ${method}`);
    }
  });

  it("show a new check result and a new author name at once", async () => {
    const author = await login("AUTHOR");
    const post = await publish(author, {
      draftContent: "```js run name=sum\nconsole.log(1);\n```\n",
    });
    expect((await readPost(post.slug)).body.post.check.status).toBe("NOT_CHECKED");

    const secret = { headers: { Authorization: `Bearer ${VERIFIER_SECRET}` } } as TestUser;
    const queue = await send(secret, "get", "/internal/verifier/queue?runId=run-1");
    const { id, ticket } = queue.body.snippets[0];
    const result = {
      snippetId: id,
      ticket,
      result: "PASSED",
      output: "1",
      errorMessage: null,
      nodeVersion: "v26.13.0",
      resolvedPackages: {},
      durationMs: 5,
    };
    const saved = await send(secret, "post", "/internal/verifier/results", {
      runId: "run-1",
      results: [result],
    });
    expect(saved.body.saved).toBe(1);
    expect((await readPost(post.slug)).body.post.check.status).toBe("WORKING");

    await send(author, "patch", "/me", { displayName: "New Name" });
    expect((await readPost(post.slug)).body.post.author.displayName).toBe("New Name");
  });

  it("do not keep answers that a visitor can invent without end", async () => {
    const before = redis.values.size;
    await send(null, "get", "/posts?tag=does-not-exist");
    await send(null, "get", "/posts?author=nobody");
    await readPost("no-such-post");
    await send(null, "get", `/posts?cursor=2026-01-01T00:00:00.000Z_${crypto.randomUUID()}`);
    expect(redis.values.size).toBe(before);
  });
});

describe("when Redis is down", () => {
  it("reads and publishes as before, and never shows the old answer later", async () => {
    const author = await login("AUTHOR");
    const post = await publish(author, { title: "Before" });
    expect((await readPost(post.slug)).body.post.title).toBe("Before");

    redis.isDown = true;
    expect((await edit(author, post.id, "During")).status).toBe(200);
    expect((await readPost(post.slug)).body.post.title).toBe("During");

    // The old answer is still in there, but the clear that got lost is done first.
    redis.isDown = false;
    expect((await readPost(post.slug)).body.post.title).toBe("During");
  });
});

describe("the cache of the website", () => {
  it("is cleared with the secret after a publish, and not after an autosave", async () => {
    const author = await login("AUTHOR");
    const post = await publish(author);
    calls.length = 0;
    await send(author, "patch", `/posts/${post.id}`, { title: "Draft" });
    expect(calls).toEqual([]);
    await send(author, "post", `/posts/${post.id}/publish`, {});
    expect(calls).toEqual([`POST /api/revalidate Bearer ${WEB_API_SECRET}`]);
  });

  it("does not stop a publish when it fails", async () => {
    websiteStatus = 500;
    const post = await publish(await login("AUTHOR"));
    expect(post.status).toBe("PUBLISHED");
  });
});

it("does not keep an old answer that was on its way during a change", async () => {
  const store = createFakeRedis();
  const cache = createPublicCache(store, async () => {});
  let release: ((value: string) => void) | undefined;
  const started = vi.fn();
  const old = cache.remember("post", () => {
    started();
    return new Promise<string>((resolve) => (release = resolve));
  });
  await vi.waitFor(() => expect(started).toHaveBeenCalled());
  await cache.clear();
  release?.("old");
  expect(await old).toBe("old");
  expect(await cache.remember("post", async () => "new")).toBe("new");
});
