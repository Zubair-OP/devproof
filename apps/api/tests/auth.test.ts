import { randomUUID } from "node:crypto";
import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { createLogger } from "../src/lib/logger.js";
import { createPrisma } from "../src/lib/prisma.js";
import { createTokenVerifier } from "../src/lib/token-verifier.js";
import { createAuthenticate } from "../src/middleware/authenticate.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import { requireOwner, requireRole } from "../src/middleware/permissions.js";
import { createProfileService } from "../src/modules/profiles/profiles.service.js";
import { requiredEnv } from "./helpers/env.js";
import { startFakeSupabase } from "./helpers/fake-supabase.js";

const prisma = createPrisma(inject("databaseUrl"));
const supabase = await startFakeSupabase();
const env = loadEnv({ ...requiredEnv, NODE_ENV: "test", SUPABASE_URL: supabase.url });
const logger = createLogger(env);
const verifyToken = createTokenVerifier(env);
const app = createApp({ env, logger, prisma, verifyToken });

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Creates a logged in user with the given role. */
async function login(role: "READER" | "AUTHOR" | "ADMIN" = "READER", isBanned = false) {
  const id = randomUUID();
  await prisma.profile.create({
    data: { id, username: `user-${id.slice(0, 8)}`, displayName: "Test User", role, isBanned },
  });
  return { id, headers: bearer(supabase.token({ userId: id })) };
}
const roleOf = async (id: string) =>
  (await prisma.profile.findUniqueOrThrow({ where: { id } })).role;

afterAll(async () => {
  await prisma.$disconnect();
  await supabase.stop();
});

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
    const offlineApp = createApp({ env, logger, prisma, verifyToken: offline });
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

// Real author routes come in Phase 3. These small routes test the middleware until then.
describe("roles and ownership", () => {
  const guarded = express();
  let owner: Awaited<ReturnType<typeof login>>;

  beforeAll(async () => {
    owner = await login("AUTHOR");
    guarded.use(pinoHttp({ logger }));
    guarded.use(createAuthenticate(verifyToken, createProfileService(prisma)));
    guarded.get("/author", requireRole("AUTHOR"), (_req, res) => void res.sendStatus(200));
    guarded.get("/admin", requireRole("ADMIN"), (_req, res) => void res.sendStatus(200));
    const findOwner = async (id: unknown) => (id === "missing" ? null : owner.id);
    guarded.get(
      "/owner/:id",
      requireOwner((req) => findOwner(req.params.id)),
      (_req, res) => void res.sendStatus(200),
    );
    guarded.get(
      "/owner-or-admin/:id",
      requireOwner((req) => findOwner(req.params.id), { allowAdmin: true }),
      (_req, res) => void res.sendStatus(200),
    );
    guarded.use(errorHandler);
  });

  it.each([
    ["READER", "/author", 403],
    ["AUTHOR", "/author", 200],
    ["ADMIN", "/author", 200],
    ["READER", "/admin", 403],
    ["AUTHOR", "/admin", 403],
    ["ADMIN", "/admin", 200],
    ["AUTHOR", "/owner/1", 403],
    ["ADMIN", "/owner/1", 403],
    ["AUTHOR", "/owner-or-admin/1", 403],
    ["ADMIN", "/owner-or-admin/1", 200],
    ["ADMIN", "/owner-or-admin/missing", 404],
  ] as const)("%s on %s gets %i", async (role, path, status) => {
    const user = await login(role);
    expect((await request(guarded).get(path).set(user.headers)).status).toBe(status);
  });

  it("lets the owner in", async () => {
    expect((await request(guarded).get("/owner/1").set(owner.headers)).status).toBe(200);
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
