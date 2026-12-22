import { pino, type Logger } from "pino";
import type { Env } from "../config/env.js";

export function createLogger(env: Pick<Env, "NODE_ENV">): Logger {
  return pino({
    level: env.NODE_ENV === "test" ? "silent" : "info",
    // Tokens and cookies must never reach the logs.
    redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
  });
}
