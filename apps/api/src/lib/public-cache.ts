import { randomUUID } from "node:crypto";
import type { Redis } from "./redis.js";

/** Seconds. Only matters when a clear got lost, because every change clears the cache. */
const KEEP = 300;
const VERSION_KEY = "public:version";

/**
 * Keeps answers that are the same for every reader. Without Redis it reads the database each time.
 *
 * All keys have the current version in their name. To clear the cache we only write a new version,
 * and the old answers are never read again. A slow request that started before the change saves its
 * old answer under the old version, so it can do no harm.
 */
export function createPublicCache(redis: Redis | null, clearWebsite: () => Promise<void>) {
  // A clear that did not reach Redis. Nothing may be read from the cache before it is done.
  let needsClear = false;

  async function clearRedis(store: Redis) {
    needsClear = true;
    await store.set(VERSION_KEY, randomUUID());
    needsClear = false;
  }

  /** The full name of the key, or null when the cache cannot be used now. */
  async function findKey(store: Redis, name: string): Promise<string | null> {
    try {
      if (needsClear) await clearRedis(store);
      return `public:${(await store.get(VERSION_KEY)) ?? "0"}:${name}`;
    } catch {
      return null;
    }
  }

  return {
    /** Gives the kept answer, or loads it. An answer is only kept when isWorthKeeping says so. */
    async remember<T>(
      name: string,
      load: () => Promise<T>,
      isWorthKeeping: (value: T) => boolean = () => true,
    ): Promise<T> {
      const key = redis && (await findKey(redis, name));
      if (!redis || !key) return load();
      const kept = await redis.get(key).catch(() => null);
      if (kept !== null) return JSON.parse(kept) as T;

      const value = await load();
      if (isWorthKeeping(value)) await redis.set(key, JSON.stringify(value), KEEP).catch(() => {});
      return value;
    },

    /** Call it after every change that readers can see. It never fails. */
    async clear(): Promise<void> {
      if (redis) await clearRedis(redis).catch(() => {});
      // After Redis, or the website would fetch the old answer again.
      await clearWebsite();
    },
  };
}

export type PublicCache = ReturnType<typeof createPublicCache>;
