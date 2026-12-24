import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";
import type { Env } from "./config/env.js";
import type { SendEmail } from "./lib/email.js";
import type { Prisma } from "./lib/prisma.js";
import type { Storage } from "./lib/storage.js";
import type { VerifyToken } from "./lib/token-verifier.js";
import type { FindUserEmail } from "./lib/user-email.js";
import { createAuthenticate } from "./middleware/authenticate.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { createMyPostsRouter, createPostsRouter } from "./modules/posts/posts.routes.js";
import { createPostService } from "./modules/posts/posts.service.js";
import { createMeRouter, createProfilesRouter } from "./modules/profiles/profiles.routes.js";
import { createProfileService } from "./modules/profiles/profiles.service.js";
import { createSnippetsRouter } from "./modules/snippets/snippets.routes.js";
import { createSnippetService } from "./modules/snippets/snippets.service.js";
import { createUploadsRouter } from "./modules/uploads/uploads.routes.js";
import { createVerifierRouter } from "./modules/verifier/verifier.routes.js";
import { createVerifierService } from "./modules/verifier/verifier.service.js";

interface AppDependencies {
  env: Env;
  logger: Logger;
  prisma: Prisma;
  storage: Storage;
  verifyToken: VerifyToken;
  sendEmail: SendEmail | null;
  findUserEmail: FindUserEmail;
}

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp(dependencies: AppDependencies): Express {
  const { env, logger, prisma, storage, verifyToken } = dependencies;
  const profiles = createProfileService(prisma);
  const posts = createPostService(prisma, storage);
  const snippets = createSnippetService(prisma);
  const verifier = createVerifierService({ ...dependencies, webOrigin: env.WEB_ORIGIN });
  const authenticate = createAuthenticate(verifyToken, profiles);
  const app = express();

  // Logging comes first so that rejected requests are logged too.
  app.use(pinoHttp({ logger }));
  app.use(helmet());
  // A list makes cors leave out the allow header for every other origin.
  app.use(cors({ origin: [env.WEB_ORIGIN] }));
  app.use(express.json({ limit: "1mb" }));

  // PostgreSQL cannot store the zero character, so no address with it can exist.
  app.use((req, res, next) => (/%00/.test(req.url) ? notFound(req, res, next) : next()));

  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/v1/me/posts", createMyPostsRouter(authenticate, posts));
  app.use("/api/v1/me", createMeRouter(authenticate, profiles));
  app.use("/api/v1/profiles", createProfilesRouter(profiles));
  app.use("/api/v1/posts", createPostsRouter(authenticate, posts));
  app.use("/api/v1/uploads", createUploadsRouter(authenticate, storage));
  app.use("/api/v1/snippets", createSnippetsRouter(snippets));
  app.use("/api/v1/internal/verifier", createVerifierRouter(env.VERIFIER_SECRET, verifier));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
