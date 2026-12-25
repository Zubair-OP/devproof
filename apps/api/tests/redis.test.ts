import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createLogger } from "../src/lib/logger.js";
import { createRedis } from "../src/lib/redis.js";

const logger = createLogger({ NODE_ENV: "test" });

// CI starts a real Redis for this. On a laptop without one, this part is skipped.
const url = process.env.TEST_REDIS_URL;
describe.skipIf(!url)("a real Redis", () => {
  const redis = createRedis(url ?? "redis://127.0.0.1:1", logger);
  afterAll(() => redis.close());

  /** The connection is made in the background, and a first failure pauses for 10 seconds. */
  it("counts, keeps and forgets", { timeout: 20_000 }, async () => {
    const key = `test:${randomUUID()}`;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(await redis.increment(key, 1)).toBe(1);
    expect(await redis.increment(key, 1)).toBe(2);
    await redis.set(`${key}:kept`, "yes");
    await redis.set(`${key}:short`, "yes", 1);
    expect(await redis.get(`${key}:short`)).toBe("yes");

    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(await redis.get(key)).toBeNull();
    expect(await redis.get(`${key}:short`)).toBeNull();
    expect(await redis.get(`${key}:kept`)).toBe("yes");
  });
});

it("fails fast when nobody answers, so the site can go on without it", async () => {
  const redis = createRedis("redis://127.0.0.1:1", logger);
  const start = Date.now();
  await expect(redis.get("a")).rejects.toThrow();
  await expect(redis.set("a", "b", 5)).rejects.toThrow("paused");
  await expect(redis.increment("a", 5)).rejects.toThrow("paused");
  expect(Date.now() - start).toBeLessThan(1000);
  redis.close();
});
