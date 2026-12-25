import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createLogger } from "../src/lib/logger.js";
import { createErrorHandler } from "../src/middleware/error-handler.js";
import { refuseBanned, requireOwner, requireRole } from "../src/middleware/permissions.js";

const OWNER = "owner-id";
type Viewer = { id?: string; role?: "READER" | "AUTHOR" | "ADMIN"; isBanned?: boolean };

/** Sends one request through a check, as this user. */
async function visit(check: express.RequestHandler, viewer: Viewer | null) {
  const app = express();
  app.use(pinoHttp({ logger: createLogger({ NODE_ENV: "test" }) }));
  app.use((_req, res, next) => {
    if (viewer) res.locals.profile = { id: "other-id", role: "READER", isBanned: false, ...viewer };
    next();
  });
  app.get("/", check, (_req, res) => void res.json({ ok: true }));
  app.use(createErrorHandler(() => {}));
  const { status, body } = await request(app).get("/");
  return status === 200 ? 200 : `${status} ${body.error.code}`;
}

describe("requireRole", () => {
  it.each([
    ["READER", "READER", 200],
    ["READER", "AUTHOR", "403 FORBIDDEN"],
    ["READER", "ADMIN", "403 FORBIDDEN"],
    ["AUTHOR", "READER", 200],
    ["AUTHOR", "AUTHOR", 200],
    ["AUTHOR", "ADMIN", "403 FORBIDDEN"],
    ["ADMIN", "READER", 200],
    ["ADMIN", "AUTHOR", 200],
    ["ADMIN", "ADMIN", 200],
  ] as const)("a %s on a route for %s gets %s", async (role, needed, result) => {
    expect(await visit(requireRole(needed), { role })).toBe(result);
  });

  it("stays closed when a route forgot the login check", async () => {
    expect(await visit(requireRole("READER"), null)).toBe("500 INTERNAL_ERROR");
  });
});

describe("refuseBanned", () => {
  it("stops only banned users", async () => {
    expect(await visit(refuseBanned, { isBanned: false })).toBe(200);
    expect(await visit(refuseBanned, { role: "ADMIN", isBanned: true })).toBe("403 ACCOUNT_BANNED");
  });
});

describe("requireOwner", () => {
  const ownerOnly = requireOwner(async () => OWNER);
  const ownerOrAdmin = requireOwner(async () => OWNER, { allowAdmin: true });

  it.each([
    ["the owner", { id: OWNER }, 200, 200],
    ["another user", { role: "AUTHOR" }, "403 FORBIDDEN", "403 FORBIDDEN"],
    ["an admin", { role: "ADMIN" }, "403 FORBIDDEN", 200],
  ] as const)("%s", async (_who, viewer, alone, withAdmins) => {
    expect(await visit(ownerOnly, viewer)).toBe(alone);
    expect(await visit(ownerOrAdmin, viewer)).toBe(withAdmins);
  });

  it("gives 404 for something that does not exist, also to an admin", async () => {
    const missing = requireOwner(async () => null, { allowAdmin: true });
    expect(await visit(missing, { role: "ADMIN" })).toBe("404 NOT_FOUND");
  });
});
