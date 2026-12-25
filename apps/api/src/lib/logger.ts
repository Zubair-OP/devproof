import { pino, type Logger } from "pino";
import type { Env } from "../config/env.js";

export function createLogger(env: Pick<Env, "NODE_ENV">): Logger {
  return pino({
    level: env.NODE_ENV === "test" ? "silent" : "info",
    // Tokens, cookies and the IP address of a visitor must never reach the logs.
    redact: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      'req.headers["cf-connecting-ip"]',
      'req.headers["true-client-ip"]',
      'req.headers["x-forwarded-for"]',
      'req.headers["x-visitor-ip"]',
      'req.headers["x-website-secret"]',
      "req.remoteAddress",
    ],
  });
}
