import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createEmailSender } from "./lib/email.js";
import { createLogger } from "./lib/logger.js";
import { createPrisma } from "./lib/prisma.js";
import { createStorage } from "./lib/storage.js";
import { createTokenVerifier } from "./lib/token-verifier.js";
import { createUserEmailFinder } from "./lib/user-email.js";

const env = loadEnv(process.env);
const logger = createLogger(env);
const prisma = createPrisma(env.DATABASE_URL);
const storage = createStorage(env);
const verifyToken = createTokenVerifier(env);

const sendEmail = createEmailSender(env);
const findUserEmail = createUserEmailFinder(env);

if (!env.VISITOR_HASH_SECRET)
  logger.warn("VISITOR_HASH_SECRET is missing, so no views are counted");

const app = createApp({
  env,
  logger,
  prisma,
  storage,
  verifyToken,
  sendEmail,
  findUserEmail,
});
const server = app.listen(env.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, "API could not start");
    process.exit(1);
  }
  logger.info(`API is running on port ${env.PORT}`);
});

// The host sends SIGTERM before a restart. Finish open requests first.
process.on("SIGTERM", () => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
});
