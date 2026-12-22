import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";
import type { Env } from "./config/env.js";
import type { Prisma } from "./lib/prisma.js";
import type { VerifyToken } from "./lib/token-verifier.js";
import { createAuthenticate } from "./middleware/authenticate.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { createMeRouter } from "./modules/profiles/profiles.routes.js";
import { createProfileService } from "./modules/profiles/profiles.service.js";

interface AppDependencies {
  env: Env;
  logger: Logger;
  prisma: Prisma;
  verifyToken: VerifyToken;
}

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp({ env, logger, prisma, verifyToken }: AppDependencies): Express {
  const profiles = createProfileService(prisma);
  const authenticate = createAuthenticate(verifyToken, profiles);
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

  app.use("/api/v1/me", createMeRouter(authenticate, profiles));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
