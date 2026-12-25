import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { createLogger } from "../src/lib/logger.js";
import { createPrisma } from "../src/lib/prisma.js";
import { createStorage } from "../src/lib/storage.js";
import { requiredEnv } from "./helpers/env.js";
import { noLimits } from "./helpers/test-app.js";

const env = loadEnv({ ...requiredEnv, NODE_ENV: "test", WEB_ORIGIN: "http://localhost:3000" });
const app = createApp({
  env,
  logger: createLogger(env),
  // No route in this file needs the database or a login.
  prisma: createPrisma(env.DATABASE_URL),
  storage: createStorage(env),
  verifyToken: async () => null,
  sendEmail: null,
  findUserEmail: async () => "",
  redis: null,
  limiter: noLimits,
  reportError: () => {},
});

describe("health", () => {
  it("returns 200", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("errors use the shared format", () => {
  it("returns 404 for an unknown route", async () => {
    const res = await request(app).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: "ROUTE_NOT_FOUND", message: "This route does not exist." },
    });
  });

  it("returns 400 for broken JSON", async () => {
    const res = await request(app)
      .post("/api/v1/health")
      .set("Content-Type", "application/json")
      .send("{broken");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("returns 413 for a body over 1 MB", async () => {
    const res = await request(app)
      .post("/api/v1/health")
      .send({ text: "a".repeat(1024 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("BODY_TOO_LARGE");
  });
});

describe("security headers", () => {
  it("adds Helmet headers and hides Express", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("allows the web origin", async () => {
    const res = await request(app).get("/api/v1/health").set("Origin", "http://localhost:3000");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
  });

  it("does not allow any other origin", async () => {
    const res = await request(app).get("/api/v1/health").set("Origin", "https://evil.test");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
