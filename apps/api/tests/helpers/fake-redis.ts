import type { Redis } from "../../src/lib/redis.js";

/** Redis in memory, with a switch to break it. tests/redis.test.ts tests the real one. */
export function createFakeRedis() {
  const values = new Map<string, string>();
  const fake = {
    values,
    isDown: false,
    /** Commands that arrived, also the ones that failed. */
    commands: 0,
  };
  const run = <T>(command: () => T) => {
    fake.commands++;
    if (fake.isDown) throw new Error("Redis is down");
    return command();
  };
  const redis: Redis = {
    increment: async (key) =>
      run(() => {
        const count = Number(values.get(key) ?? 0) + 1;
        values.set(key, String(count));
        return count;
      }),
    get: async (key) => run(() => values.get(key) ?? null),
    set: async (key, value) => run(() => void values.set(key, value)),
  };
  return Object.assign(fake, redis);
}
