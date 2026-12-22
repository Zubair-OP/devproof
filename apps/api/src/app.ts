import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";
import type { Env } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp(env: Env, logger: Logger): Express {
  const app = express();

  // Logging comes first so that rejected requests are logged too.
  app.use(pinoHttp({ logger }));
  app.use(helmet());
  // A list makes cors leave out the allow header for every other origin.
  app.use(cors({ origin: [env.WEB_ORIGIN] }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
