import { randomUUID } from "node:crypto";
import type { CheckReport, CheckResult, QueuedSnippet } from "@devproof/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { startTestApp, VERIFIER_SECRET, type TestUser } from "./helpers/test-app.js";

const test = await startTestApp();
const { app, login, prisma, emails } = test;
const QUEUE = "/api/v1/internal/verifier/queue";
const RESULTS = "/api/v1/internal/verifier/results";
let author: TestUser;

beforeAll(async () => {
  author = await login("AUTHOR");
});
beforeEach(async () => {
  await prisma.post.deleteMany();
  emails.length = 0;
});
afterAll(test.stop);

const block = (name: string, code = `console.log("${name}");`, options = "") =>
  `\`\`\`js run name=${name}${options}\n${code}\n\`\`\`\n\n`;

async function publish(content: string, id?: string): Promise<{ id: string; slug: string }> {
  const as = (path: string, method: "post" | "patch") =>
    request(app)[method](`/api/v1/posts${path}`).set(author.headers);
  const postId = id ?? (await as("", "post")).body.post.id;
  await as(`/${postId}`, "patch").send({ title: `Post ${randomUUID()}`, draftContent: content });
  const res = await as(`/${postId}/publish`, "post").send({});
  expect(res.status).toBe(200);
  return res.body.post;
}

const secret = { Authorization: `Bearer ${VERIFIER_SECRET}` };
const newRun = () => `run-${randomUUID()}`;

async function takeQueue(runId = newRun()) {
  const res = await request(app).get(QUEUE).query({ runId }).set(secret);
  expect(res.status).toBe(200);
  return { runId, snippets: res.body.snippets as QueuedSnippet[] };
}
const report = (
  { id, ticket }: QueuedSnippet,
  result: CheckResult,
  more: Partial<CheckReport> = {},
): CheckReport => ({
  snippetId: id,
  ticket,
  result,
  output: "out",
  errorMessage: result === "PASSED" ? null : "Error: boom",
  nodeVersion: "v26.13.0",
  resolvedPackages: { lodash: "4.17.21" },
  durationMs: 50,
  ...more,
});
const sendResults = (runId: string, results: unknown[]) =>
  request(app).post(RESULTS).set(secret).send({ runId, results });

/** One whole nightly run in which every snippet gets the same result. */
async function runAll(result: CheckResult, more: Partial<CheckReport> = {}) {
  const { runId, snippets } = await takeQueue();
  const res = await sendResults(
    runId,
    snippets.map((snippet) => report(snippet, result, more)),
  );
  expect(res.status).toBe(200);
  return res.body;
}
const publicPost = async (slug: string) =>
  (await request(app).get(`/api/v1/posts/${slug}`)).body.post;

describe("the verifier secret", () => {
  it.each([
    ["no header", undefined],
    ["a wrong secret", `Bearer ${"x".repeat(40)}`],
    ["a part of the secret", `Bearer ${VERIFIER_SECRET.slice(0, -1)}`],
    ["a longer secret", `Bearer ${VERIFIER_SECRET}x`],
    ["another scheme", `Basic ${VERIFIER_SECRET}`],
  ])("rejects %s", async (_name, value) => {
    const headers = value ? { Authorization: value } : {};
    const queue = await request(app).get(QUEUE).query({ runId: "a" }).set(headers);
    const results = await request(app).post(RESULTS).set(headers).send({});
    expect([queue.status, results.status]).toEqual([401, 401]);
  });

  it("does not accept the login of an admin", async () => {
    const admin = await login("ADMIN");
    const res = await request(app).get(QUEUE).query({ runId: "a" }).set(admin.headers);
    expect(res.status).toBe(401);
  });

  it("closes the routes when no secret is set", async () => {
    const env = { ...test.env, VERIFIER_SECRET: undefined };
    const res = await request(createApp({ ...test, env }))
      .get(QUEUE)
      .set("Authorization", "Bearer undefined");
    expect(res.status).toBe(503);
  });
});

describe("GET /internal/verifier/queue", () => {
  it("returns only enabled snippets that readers see now", async () => {
    const post = await publish(block("old"));
    await publish(block("new", "1;") + block("off", "2;", " check=off"), post.id);
    const archived = await publish(block("archived"));
    await request(app).post(`/api/v1/posts/${archived.id}/archive`).set(author.headers);
    const draft = await request(app).post("/api/v1/posts").set(author.headers);
    await request(app)
      .patch(`/api/v1/posts/${draft.body.post.id}`)
      .set(author.headers)
      .send({ draftContent: block("draft") });

    const { snippets } = await takeQueue();
    expect(snippets).toEqual([
      {
        id: expect.any(String),
        code: "1;",
        packages: [],
        expectedOutput: null,
        ticket: expect.any(String),
      },
    ]);
  });

  it("gives at most 100, longest wait first, also when a run never reports", async () => {
    await publish(Array.from({ length: 60 }, (_, i) => block(`a${i}`)).join(""));
    await publish(Array.from({ length: 60 }, (_, i) => block(`b${i}`)).join(""));
    const first = await takeQueue();
    const second = await takeQueue();
    expect([first.snippets.length, second.snippets.length]).toEqual([100, 100]);
    const seen = new Set(first.snippets.map(({ id }) => id));
    // The 20 that the first run did not get come first in the second one.
    expect(second.snippets.slice(0, 20).some(({ id }) => seen.has(id))).toBe(false);
    expect(second.snippets.slice(20).every(({ id }) => seen.has(id))).toBe(true);
  });

  it("checks the run ID", async () => {
    for (const runId of ["", "a b", "x".repeat(65)]) {
      expect((await request(app).get(QUEUE).query({ runId }).set(secret)).status).toBe(400);
    }
  });
});

describe("the status rules", () => {
  it("moves the badge to Working and Broken with the time of the check", async () => {
    const { slug } = await publish(block("a"));
    expect((await publicPost(slug)).check).toMatchObject({
      status: "NOT_CHECKED",
      checkedAt: null,
    });
    for (const [result, status] of [
      ["PASSED", "WORKING"],
      ["FAILED", "BROKEN"],
      ["PASSED", "WORKING"],
    ] as const) {
      const start = new Date().toISOString();
      await runAll(result);
      const { snippets } = await publicPost(slug);
      expect(snippets[0]).toMatchObject({ name: "a", status, checkEnabled: true });
      expect(snippets[0].checkedAt >= start).toBe(true);
    }
  });

  it("keeps the badge and its time after a system error, and saves the error", async () => {
    const { slug } = await publish(block("a"));
    await runAll("PASSED");
    const before = (await publicPost(slug)).snippets;
    // Our side broke before npm installed anything, so there are no package versions.
    await runAll("SYSTEM_ERROR", { resolvedPackages: null });
    expect((await publicPost(slug)).snippets).toEqual(before);
    expect(await prisma.checkRun.count({ where: { result: "SYSTEM_ERROR" } })).toBe(1);
    expect(emails).toHaveLength(0);
  });

  it("counts the blocks of a post", async () => {
    const { slug } = await publish(block("a") + block("b") + block("c") + block("d"));
    const { runId, snippets } = await takeQueue();
    const [a, b, c] = snippets as [QueuedSnippet, QueuedSnippet, QueuedSnippet];
    await sendResults(runId, [report(a, "PASSED"), report(b, "PASSED"), report(c, "FAILED")]);
    expect((await publicPost(slug)).check).toMatchObject({
      status: "BROKEN",
      working: 2,
      broken: 1,
      total: 4,
    });
  });
});

describe("POST /internal/verifier/results", () => {
  it("ignores the same result sent again, also at the same moment", async () => {
    await publish(block("a"));
    await runAll("PASSED");
    const { runId, snippets } = await takeQueue();
    const body = [report(snippets[0]!, "FAILED")];
    const answers = await Promise.all([1, 2, 3].map(() => sendResults(runId, body)));
    expect(answers.map((res) => res.body.saved).toSorted()).toEqual([0, 0, 1]);
    expect(await prisma.checkRun.count({ where: { runId } })).toBe(1);
    expect(emails).toHaveLength(1);
  });

  it("ignores results for snippets that the run did not get", async () => {
    const { slug } = await publish(block("a") + block("b"));
    const { runId, snippets } = await takeQueue();
    const [a, b] = snippets as [QueuedSnippet, QueuedSnippet];
    const res = await sendResults(runId, [
      report({ ...b, ticket: a.ticket }, "PASSED"),
      report({ ...b, ticket: "" }, "PASSED"),
      report({ ...a, id: randomUUID() }, "PASSED"),
    ]);
    expect(res.body).toMatchObject({ saved: 0, ignored: 3 });
    // A ticket belongs to one run.
    expect((await sendResults(newRun(), [report(a, "PASSED")])).body.saved).toBe(0);
    expect((await publicPost(slug)).check.status).toBe("NOT_CHECKED");
  });

  it("ignores a snippet that was deleted during the run", async () => {
    const post = await publish(block("a"));
    const { runId, snippets } = await takeQueue();
    await request(app).delete(`/api/v1/posts/${post.id}`).set(author.headers);
    const res = await sendResults(runId, [report(snippets[0]!, "PASSED")]);
    expect([res.status, res.body.ignored]).toEqual([200, 1]);
  });

  it("removes characters that the database cannot store", async () => {
    await publish(block("a"));
    const { runId, snippets } = await takeQueue();
    const output = "a\0b\u001b[31mc\n\td\ud800<script>";
    const res = await sendResults(runId, [report(snippets[0]!, "PASSED", { output })]);
    expect(res.status).toBe(200);
    const saved = await prisma.checkRun.findFirstOrThrow({ where: { runId } });
    expect(saved.output).toBe("ab[31mc\n\td\ufffd<script>");
  });

  it.each([
    ["an unknown result", { result: "GREAT" }],
    ["too much output", { output: "x".repeat(10 * 1024 + 1) }],
    ["a too long error", { errorMessage: "x".repeat(2001) }],
    ["a wrong Node.js version", { nodeVersion: "<b>26</b>" }],
    ["a wrong package version", { resolvedPackages: { a: "https://evil.test" } }],
    [
      "too many packages",
      { resolvedPackages: Object.fromEntries([..."abcdef"].map((name) => [name, "1.0.0"])) },
    ],
    ["an extra field", { status: "WORKING" }],
    ["a wrong ID", { snippetId: "1" }],
    ["a wrong time", { durationMs: -1 }],
  ])("rejects %s and saves nothing", async (_name, change) => {
    await publish(block("a"));
    const { runId, snippets } = await takeQueue();
    const res = await sendResults(runId, [{ ...report(snippets[0]!, "PASSED"), ...change }]);
    expect(res.status).toBe(400);
    expect(await prisma.checkRun.count({ where: { runId } })).toBe(0);
  });

  it("takes 10 full results in one request", async () => {
    await publish(Array.from({ length: 10 }, (_, i) => block(`a${i}`)).join(""));
    const { runId, snippets } = await takeQueue();
    // Control characters take the most room in JSON.
    const output = "\u0001".repeat(10 * 1024);
    const results = snippets.map((snippet) => report(snippet, "PASSED", { output }));
    expect((await sendResults(runId, results)).body.saved).toBe(10);
  });
});

describe("the email about broken code", () => {
  it("goes out once when Working turns into Broken, and again only after a fix", async () => {
    const post = await publish(block("sum-numbers"));
    await runAll("FAILED"); // It never worked, so nothing stopped working.
    expect(emails).toHaveLength(0);

    await runAll("PASSED");
    expect(await runAll("FAILED")).toMatchObject({ emailsSent: 1, emailsFailed: 0 });
    await runAll("FAILED");
    await runAll("SYSTEM_ERROR");
    await runAll("FAILED");
    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({ to: `${author.id}@devproof.test` });
    expect(emails[0]!.text).toContain("sum-numbers");
    expect(emails[0]!.text).toContain("Error: boom");
    expect(emails[0]!.text).toContain(`/posts/${post.slug}`);
    expect(await prisma.checkRun.count({ where: { alertSentAt: { not: null } } })).toBe(1);

    await runAll("PASSED");
    await runAll("FAILED");
    expect(emails).toHaveLength(2);
  });

  it("does not go out for a version that readers no longer see", async () => {
    const post = await publish(block("a"));
    await runAll("PASSED");
    const { runId, snippets } = await takeQueue();
    await publish(block("a", "2;"), post.id);
    await sendResults(runId, [report(snippets[0]!, "FAILED")]);
    expect(emails).toHaveLength(0);
  });

  it("does not stop the results when it fails", async () => {
    const { slug } = await publish(block("a"));
    await runAll("PASSED");
    const { runId, snippets } = await takeQueue();
    const sendEmail = () => Promise.reject(new Error("Resend is down"));
    const res = await request(createApp({ ...test, sendEmail }))
      .post(RESULTS)
      .set(secret)
      .send({ runId, results: [report(snippets[0]!, "FAILED")] });
    expect(res.body).toMatchObject({ saved: 1, emailsSent: 0, emailsFailed: 1 });
    expect((await publicPost(slug)).check.status).toBe("BROKEN");
  });

  it("is skipped when Resend is not set up", async () => {
    await publish(block("a"));
    await runAll("PASSED");
    const { runId, snippets } = await takeQueue();
    const res = await request(createApp({ ...test, sendEmail: null }))
      .post(RESULTS)
      .set(secret)
      .send({ runId, results: [report(snippets[0]!, "FAILED")] });
    expect(res.body).toMatchObject({ saved: 1, emailsSent: 0, emailsFailed: 0 });
  });
});

describe("publishing again", () => {
  it("keeps the badge of blocks that did not change", async () => {
    const post = await publish(
      block("same", "1;", " packages=zod,lodash") + block("changed") + block("turned-off"),
    );
    await runAll("PASSED");
    const { snippets: before } = await publicPost(post.slug);
    await publish(
      block("new-name", "1;", " packages=lodash,zod") +
        block("changed", "2;") +
        block("turned-off", undefined, " check=off"),
      post.id,
    );
    const { snippets } = await publicPost(post.slug);
    const find = (list: typeof snippets, name: string) =>
      list.find((snippet: { name: string }) => snippet.name === name);
    expect(find(snippets, "new-name")).toMatchObject({
      status: "WORKING",
      checkedAt: find(before, "same").checkedAt,
    });
    expect(find(snippets, "changed")).toMatchObject({ status: "NOT_CHECKED", checkedAt: null });
    expect(find(snippets, "turned-off")).toMatchObject({
      status: "NOT_CHECKED",
      checkedAt: null,
      checkEnabled: false,
    });
  });

  it.each([
    ["other packages", block("a", "1;", " packages=zod")],
    ["other output", `${block("a", "1;")}\`\`\`output for=a\n1\n\`\`\``],
  ])("starts over with %s", async (_name, content) => {
    const post = await publish(block("a", "1;"));
    await runAll("PASSED");
    await publish(content, post.id);
    expect((await publicPost(post.slug)).check.status).toBe("NOT_CHECKED");
  });

  it("gets the badge back to Working after a fix and the next check", async () => {
    const post = await publish(block("a", "throw 1;"));
    await runAll("FAILED");
    await publish(block("a", "1;"), post.id);
    expect((await publicPost(post.slug)).check.status).toBe("NOT_CHECKED");
    await runAll("PASSED");
    expect((await publicPost(post.slug)).check.status).toBe("WORKING");
  });
});

describe("GET /snippets/:id/checks", () => {
  const checksOf = (id: string) => request(app).get(`/api/v1/snippets/${id}/checks`);

  it("shows the last 10 checks to everyone, newest first", async () => {
    const { slug } = await publish(block("a"));
    for (let i = 0; i < 11; i++) await runAll("PASSED");
    await runAll("FAILED");
    const { snippets } = await publicPost(slug);
    const { status, body } = await checksOf(snippets[0].id);
    expect(status).toBe(200);
    expect(body.checks).toHaveLength(10);
    expect(body.checks[0]).toEqual({
      id: expect.any(String),
      result: "FAILED",
      checkedAt: snippets[0].checkedAt,
      output: "out",
      errorMessage: "Error: boom",
      nodeVersion: "v26.13.0",
      packages: { lodash: "4.17.21" },
      durationMs: 50,
    });
  });

  it("hides the checks of an archived post", async () => {
    const post = await publish(block("a"));
    const { snippets } = await publicPost(post.slug);
    await request(app).post(`/api/v1/posts/${post.id}/archive`).set(author.headers);
    expect((await checksOf(snippets[0].id)).status).toBe(404);
    expect((await checksOf(randomUUID())).status).toBe(404);
    expect((await checksOf("1")).status).toBe(400);
  });
});

it("lists posts with broken code first, over all pages", async () => {
  const old = await publish(block("b", "2;") + block("a", "1;"));
  const { runId, snippets } = await takeQueue();
  await sendResults(
    runId,
    snippets.map((snippet) => report(snippet, "FAILED")),
  );
  for (let i = 0; i < 21; i++) await request(app).post("/api/v1/posts").set(author.headers);
  const fixed = await publish(block("c"));

  const list = async (cursor = "") =>
    (await request(app).get(`/api/v1/me/posts${cursor}`).set(author.headers)).body;
  const first = await list();
  const second = await list(`?cursor=${first.nextCursor}`);
  expect(first.posts[0]).toMatchObject({ id: old.id, brokenSnippets: ["a", "b"] });
  expect(first.posts[1]).toMatchObject({ id: fixed.id, brokenSnippets: [] });
  const ids = [...first.posts, ...second.posts].map((post: { id: string }) => post.id);
  expect([ids.length, new Set(ids).size]).toEqual([23, 23]);

  // The list also goes on when the page ends exactly at a broken post.
  const afterBroken = await list(`?cursor=${old.id}`);
  expect(afterBroken.posts[0].id).toBe(fixed.id);
});
