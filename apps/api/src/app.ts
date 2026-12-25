import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";
import type { Env } from "./config/env.js";
import type { SendEmail } from "./lib/email.js";
import type { ReportError } from "./lib/error-reporter.js";
import type { Prisma } from "./lib/prisma.js";
import { createPublicCache } from "./lib/public-cache.js";
import type { RateLimiter } from "./lib/rate-limiter.js";
import type { Redis } from "./lib/redis.js";
import type { Storage } from "./lib/storage.js";
import type { VerifyToken } from "./lib/token-verifier.js";
import type { FindUserEmail } from "./lib/user-email.js";
import { createVisitors } from "./lib/visitor.js";
import { createWebsiteCacheClearer } from "./lib/website-cache.js";
import { createAuthenticate } from "./middleware/authenticate.js";
import { createErrorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { createLimits } from "./middleware/rate-limit.js";
import { createAdminRouter } from "./modules/admin/admin.routes.js";
import { createAdminService } from "./modules/admin/admin.service.js";
import { createAnalyticsRouter, createViewsRouter } from "./modules/analytics/analytics.routes.js";
import { createAnalyticsService } from "./modules/analytics/analytics.service.js";
import {
  createCommentsRouter,
  createPostCommentsRouter,
} from "./modules/comments/comments.routes.js";
import { createCommentService } from "./modules/comments/comments.service.js";
import { createMyPostsRouter, createPostsRouter } from "./modules/posts/posts.routes.js";
import { createPostService } from "./modules/posts/posts.service.js";
import { createMeRouter, createProfilesRouter } from "./modules/profiles/profiles.routes.js";
import { createProfileService } from "./modules/profiles/profiles.service.js";
import {
  createBookmarksRouter,
  createReactionsRouter,
} from "./modules/reactions/reactions.routes.js";
import { createReactionService } from "./modules/reactions/reactions.service.js";
import { createReportsRouter } from "./modules/reports/reports.routes.js";
import { createReportService } from "./modules/reports/reports.service.js";
import { createSearchRouter, createTagsRouter } from "./modules/search/search.routes.js";
import { createSearchService } from "./modules/search/search.service.js";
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
  /** Null when Redis is not set up. */
  redis: Redis | null;
  limiter: RateLimiter;
  reportError: ReportError;
}

/** Builds the app without opening a port, so tests can use it directly. */
export function createApp(dependencies: AppDependencies): Express {
  const { env, logger, prisma, storage, verifyToken, redis, limiter } = dependencies;
  const visitors = createVisitors(env);
  const limits = createLimits(limiter, visitors);
  const cache = createPublicCache(redis, createWebsiteCacheClearer(env, logger));
  const profiles = createProfileService(prisma, cache);
  const posts = createPostService(prisma, storage, cache);
  const snippets = createSnippetService(prisma);
  const comments = createCommentService(prisma);
  const reactions = createReactionService(prisma);
  const reports = createReportService(prisma);
  const search = createSearchService(prisma);
  const analytics = createAnalyticsService(prisma, env.VISITOR_HASH_SECRET);
  const admin = createAdminService(prisma);
  const verifier = createVerifierService({ ...dependencies, webOrigin: env.WEB_ORIGIN, cache });
  const authenticate = createAuthenticate(verifyToken, profiles, limiter);
  const app = express();

  // Logging comes first so that rejected requests are logged too.
  app.use(pinoHttp({ logger }));
  app.use(helmet());
  // A list makes cors leave out the allow header for every other origin.
  // A browser asks first if it may send JSON. It keeps the answer for 2 hours, so the last read time
  // of a page that is being closed needs only one request.
  app.use(cors({ origin: [env.WEB_ORIGIN], maxAge: 7200 }));
  app.use(express.json({ limit: "1mb" }));

  // PostgreSQL cannot store the zero character, so no address with it can exist.
  app.use((req, res, next) => (/%00/.test(req.url) ? notFound(req, res, next) : next()));

  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/v1/me/posts", createMyPostsRouter(authenticate, posts));
  app.use("/api/v1/me/bookmarks", createBookmarksRouter(authenticate, reactions));
  app.use("/api/v1/me/analytics", createAnalyticsRouter(authenticate, analytics));
  app.use("/api/v1/me", createMeRouter(authenticate, profiles));
  app.use("/api/v1/profiles", createProfilesRouter(profiles));
  app.use("/api/v1/posts", createPostsRouter(authenticate, posts));
  app.use("/api/v1/posts", createPostCommentsRouter(authenticate, posts, comments, limits));
  app.use("/api/v1/posts", createReactionsRouter(authenticate, posts, reactions));
  app.use("/api/v1/posts", createViewsRouter(posts, analytics, visitors, limits));
  app.use("/api/v1/comments", createCommentsRouter(authenticate, comments));
  app.use("/api/v1/reports", createReportsRouter(authenticate, reports, limits));
  app.use("/api/v1/search", createSearchRouter(search, limits));
  app.use("/api/v1/tags", createTagsRouter(search));
  app.use("/api/v1/uploads", createUploadsRouter(authenticate, storage, limits));
  app.use("/api/v1/snippets", createSnippetsRouter(snippets));
  app.use("/api/v1/admin", createAdminRouter(authenticate, admin));
  app.use("/api/v1/internal/verifier", createVerifierRouter(env.VERIFIER_SECRET, verifier));

  app.use(notFound);
  app.use(createErrorHandler(dependencies.reportError));

  return app;
}
