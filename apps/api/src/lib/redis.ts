import type { Logger } from "pino";
import { createClient } from "redis";

/** The three commands we need. Every call can fail, so each caller has a plan without Redis. */
export interface Redis {
  /** Adds one and gives the new number. The key disappears after the given seconds. */
  increment(key: string, seconds: number): Promise<number>;
  get(key: string): Promise<string | null>;
  /** Without seconds the value stays. */
  set(key: string, value: string, seconds?: number): Promise<void>;
}

/** A visitor must not wait long for a Redis that does not answer. */
const COMMAND_LIMIT = 500;
/** After a problem nobody asks Redis for this time, so only one visitor had to wait. */
const PAUSE = 10_000;

export function createRedis(url: string, logger: Logger): Redis & { close(): void } {
  const client = createClient({
    url,
    RESP: 2,
    // Fail right away while there is no connection, instead of keeping commands for later.
    disableOfflineQueue: true,
    commandOptions: { timeout: COMMAND_LIMIT, rejectInFlight: true },
    socket: {
      connectTimeout: 5000,
      reconnectStrategy: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
    },
  });
  client.on("error", (error: Error) => logger.warn({ reason: error.message }, "Redis problem"));
  // It keeps trying in the background. The API starts without waiting for it.
  client.connect().catch(() => {});

  let pausedUntil = 0;
  async function run<T>(command: () => Promise<T>): Promise<T> {
    if (Date.now() < pausedUntil) throw new Error("Redis is paused after a problem");
    try {
      return await command();
    } catch (error) {
      pausedUntil = Date.now() + PAUSE;
      throw error;
    }
  }

  return {
    increment: (key, seconds) =>
      run(async () => {
        const count = await client.incr(key);
        if (count === 1) await client.expire(key, seconds);
        return count;
      }),
    get: (key) => run(() => client.get(key)),
    set: (key, value, seconds) =>
      run(async () => {
        await client.set(
          key,
          value,
          seconds ? { expiration: { type: "EX", value: seconds } } : undefined,
        );
      }),
    close: () => client.destroy(),
  };
}
