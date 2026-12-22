import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createLogger } from "./lib/logger.js";
import { createPrisma } from "./lib/prisma.js";
import { createStorage } from "./lib/storage.js";
import { createTokenVerifier } from "./lib/token-verifier.js";

const env = loadEnv(process.env);
const logger = createLogger(env);
const prisma = createPrisma(env.DATABASE_URL);
const storage = createStorage(env);
const verifyToken = createTokenVerifier(env);

const server = createApp({ env, logger, prisma, storage, verifyToken }).listen(
  env.PORT,
  (error) => {
    if (error) {
      logger.fatal({ err: error }, "API could not start");
      process.exit(1);
    }
    logger.info(`API is running on port ${env.PORT}`);
  },
);

// The host sends SIGTERM before a restart. Finish open requests first.
process.on("SIGTERM", () => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
});
