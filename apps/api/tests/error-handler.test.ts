import express from "express";
import { pinoHttp } from "pino-http";
import request from "supertest";
import { expect, it } from "vitest";
import { createLogger } from "../src/lib/logger.js";
import { errorHandler } from "../src/middleware/error-handler.js";

it("hides the details of an unexpected error", async () => {
  const app = express();
  app.use(pinoHttp({ logger: createLogger({ NODE_ENV: "test" }) }));
  app.get("/crash", () => {
    throw new Error("database password is 1234");
  });
  app.use(errorHandler);

  const res = await request(app).get("/crash");

  expect(res.status).toBe(500);
  expect(res.body.error.code).toBe("INTERNAL_ERROR");
  expect(res.text).not.toContain("password");
});
