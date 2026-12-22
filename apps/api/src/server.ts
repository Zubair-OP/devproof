import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createLogger } from "./lib/logger.js";

const env = loadEnv(process.env);
const logger = createLogger(env);

const server = createApp(env, logger).listen(env.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, "API could not start");
    process.exit(1);
  }
  logger.info(`API is running on port ${env.PORT}`);
});

// The host sends SIGTERM before a restart. Finish open requests first.
process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
