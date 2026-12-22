import { randomUUID } from "node:crypto";
import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createTokenVerifier } from "../src/lib/token-verifier.js";
import { createAuthenticate } from "../src/middleware/authenticate.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import { requireRole } from "../src/middleware/permissions.js";
import { createProfileService } from "../src/modules/profiles/profiles.service.js";
import { bearer, startTestApp } from "./helpers/test-app.js";

const test = await startTestApp();
const { app, env, logger, login, prisma, supabase, verifyToken } = test;

const roleOf = async (id: string) =>
  (await prisma.profile.findUniqueOrThrow({ where: { id } })).role;

afterAll(test.stop);

describe("tokens", () => {
  it.each([
    ["no header", {}],
    ["another scheme", { Authorization: "Basic abc" }],
    ["an empty token", { Authorization: "Bearer " }],
    ["text that is not a token", bearer("hello")],
    ["three parts that are not JSON", bearer("aGk.aGk.aGk")],
    ["an expired token", bearer(supabase.token({ expiresIn: -60 }))],
    ["a token signed with another key", bearer(supabase.token({ key: supabase.otherKey }))],
    ["an unknown key ID", bearer(supabase.token({ keyId: "nope" }))],
    ["a token that is not for a logged in user", bearer(supabase.token({ role: "anon" }))],
  ])("returns 401 for %s", async (_name, headers) => {
    const res = await request(app).get("/api/v1/me").set(headers);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 401 when the payload was changed after signing", async () => {
    const [header, , signature] = supabase.token().split(".");
    const [, otherPayload] = supabase.token().split(".");
    const res = await request(app)
      .get("/api/v1/me")
      .set(bearer(`${header}.${otherPayload}.${signature}`));
    expect(res.status).toBe(401);
  });

  it("returns 503, not 401, when Supabase cannot be reached", async () => {
    const offline = createTokenVerifier({ ...env, SUPABASE_URL: "http://127.0.0.1:1" });
    const offlineApp = createApp({ ...test, verifyToken: offline });
    const token = supabase.token({ keyId: "not-cached" });
    const res = await request(offlineApp).get("/api/v1/me").set(bearer(token));
    expect(res.status).toBe(503);
  });
});

describe("first login", () => {
  it("creates exactly one profile when many requests arrive together", async () => {
    const id = randomUUID();
    const token = supabase.token({ userId: id, metadata: { display_name: "José Malik" } });

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => request(app).get("/api/v1/me").set(bearer(token))),
    );

    expect(responses.map((res) => res.status)).toEqual(Array(20).fill(200));
    expect(new Set(responses.map((res) => res.body.profile.username)).size).toBe(1);
    expect(await prisma.profile.count({ where: { id } })).toBe(1);
    expect(responses[0]?.body.profile).toMatchObject({ id, displayName: "José Malik" });
    expect(responses[0]?.body.profile.username).toMatch(/^jose-malik-[0-9a-f]{6}$/);
  });

  it("ignores a role in user_metadata", async () => {
    const token = supabase.token({ metadata: { role: "ADMIN", display_name: "Eve" } });
    const res = await request(app).get("/api/v1/me").set(bearer(token));
    expect(res.body.profile.role).toBe("READER");
  });

  it.each([
    ["missing", undefined, "New member"],
    ["not text", { a: 1 }, "New member"],
    ["very long", "x".repeat(500), "x".repeat(50)],
    ["not Latin", "ثناء", "ثناء"],
    ["with a zero character", "A\u0000B", "A B"],
  ])("handles a display name that is %s", async (_name, display_name, expected) => {
    const token = supabase.token({ metadata: { display_name } });
    const res = await request(app).get("/api/v1/me").set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.profile.displayName).toBe(expected);
  });
});

describe("PATCH /me", () => {
  it("updates the profile and cleans the values", async () => {
    const user = await login();
    const username = `Sana-${user.id.slice(0, 6)}`;
    const res = await request(app)
      .patch("/api/v1/me")
      .set(user.headers)
      .send({ displayName: "  Sana  ", username, bio: "" });
    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({
      displayName: "Sana",
      username: username.toLowerCase(),
      bio: null,
    });
  });

  it.each([{ role: "ADMIN" }, { isBanned: false }, { id: randomUUID() }])(
    "rejects a change of %o",
    async (extra) => {
      const user = await login();
      const res = await request(app)
        .patch("/api/v1/me")
        .set(user.headers)
        .send({ displayName: "Changed", ...extra });
      expect(res.status).toBe(400);
      const row = await prisma.profile.findUniqueOrThrow({ where: { id: user.id } });
      expect(row).toMatchObject({ role: "READER", displayName: "Test User" });
    },
  );

  it.each([
    { username: "a" },
    { username: "has space" },
    { username: "admin" },
    { displayName: " " },
    { bio: "x".repeat(301) },
    { bio: "zero \u0000" },
  ])("rejects %o", async (body) => {
    const user = await login();
    const res = await request(app).patch("/api/v1/me").set(user.headers).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when there is no body", async () => {
    const user = await login();
    expect((await request(app).patch("/api/v1/me").set(user.headers)).status).toBe(400);
  });

  it("returns 409 for a username that is taken", async () => {
    const [first, second] = [await login(), await login()];
    const username = `user-${first.id.slice(0, 8)}`;
    const res = await request(app).patch("/api/v1/me").set(second.headers).send({ username });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("USERNAME_TAKEN");
  });
});

describe("POST /me/become-author", () => {
  it.each([
    ["READER", "AUTHOR"],
    ["AUTHOR", "AUTHOR"],
    ["ADMIN", "ADMIN"],
  ] as const)("changes %s to %s", async (before, after) => {
    const user = await login(before);
    const res = await request(app).post("/api/v1/me/become-author").set(user.headers);
    expect(res.status).toBe(200);
    expect(res.body.profile.role).toBe(after);
    expect(await roleOf(user.id)).toBe(after);
  });
});

describe("banned users", () => {
  it("can read but cannot write", async () => {
    const user = await login("READER", true);
    const read = await request(app).get("/api/v1/me").set(user.headers);
    const write = await request(app).post("/api/v1/me/become-author").set(user.headers);
    expect(read.status).toBe(200);
    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe("ACCOUNT_BANNED");
    expect(await roleOf(user.id)).toBe("READER");
  });
});

// posts.test.ts checks roles and ownership on the real routes. The first admin route comes in
// Phase 8, so a small route tests the admin check until then.
describe("admin role", () => {
  const guarded = express();

  beforeAll(() => {
    guarded.use(pinoHttp({ logger }));
    guarded.use(createAuthenticate(verifyToken, createProfileService(prisma)));
    guarded.get("/admin", requireRole("ADMIN"), (_req, res) => void res.sendStatus(200));
    guarded.use(errorHandler);
  });

  it.each([
    ["READER", 403],
    ["AUTHOR", 403],
    ["ADMIN", 200],
  ] as const)("%s gets %i", async (role, status) => {
    const user = await login(role);
    expect((await request(guarded).get("/admin").set(user.headers)).status).toBe(status);
  });
});

describe("database access", () => {
  it("has Row Level Security on every table and no public policies", async () => {
    const open = await prisma.$queryRaw`
      SELECT relname FROM pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity`;
    const policies = await prisma.$queryRaw`SELECT policyname FROM pg_policies`;
    expect(open).toEqual([]);
    expect(policies).toEqual([]);
  });

  it("shows no rows to another database role, even with a grant", async () => {
    await login();
    await prisma.$executeRaw`CREATE ROLE visitor`;
    await prisma.$executeRaw`GRANT SELECT ON "Profile" TO visitor`;
    const [, rows] = await prisma.$transaction([
      prisma.$executeRaw`SET LOCAL ROLE visitor`,
      prisma.$queryRaw`SELECT id FROM "Profile"`,
    ]);
    expect(rows).toEqual([]);
  });
});
