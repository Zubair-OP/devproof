import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { expect, it } from "vitest";
import { createLogger } from "../src/lib/logger.js";
import { createErrorHandler } from "../src/middleware/error-handler.js";

it("hides the details of an unexpected error", async () => {
  const app = express();
  app.use(pinoHttp({ logger: createLogger({ NODE_ENV: "test" }) }));
  const reported: unknown[][] = [];
  app.get("/crash/:name", () => {
    throw new Error("database password is 1234");
  });
  app.use(createErrorHandler((...values) => void reported.push(values)));

  const res = await request(app).get("/crash/sana?token=abc");

  expect(res.status).toBe(500);
  expect(res.body.error.code).toBe("INTERNAL_ERROR");
  expect(res.text).not.toContain("password");
  // The place is the route and not the address, which can hold a name or a token.
  expect(reported).toEqual([[expect.any(Error), "GET /crash/:name"]]);
});
