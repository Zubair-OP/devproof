import type { Redis } from "./redis.js";

/**
 * How often one account or one visitor may do something. Many phones share one IP address, so the
 * limits for visitors are higher than what one person needs.
 */
export const LIMITS = {
  /** Every change of a logged in user. Autosave alone sends up to 30 a minute. */
  write: { max: 90, seconds: 60 },
  /** New comments and reports, because they are good for spam. */
  comment: { max: 10, seconds: 60 },
  upload: { max: 30, seconds: 600 },
  search: { max: 60, seconds: 60 },
  view: { max: 120, seconds: 60 },
} as const;
export type LimitName = keyof typeof LIMITS;

/** So a flood of addresses cannot fill the memory of the server. */
const MEMORY_MAX = 10_000;

export function createRateLimiter(redis: Redis | null) {
  // The last known numbers. They take over when Redis is down, and a visitor who is already over
  // the limit costs no more Redis commands.
  const memory = new Map<string, { count: number; endsAt: number }>();

  function remember(key: string, count: number, endsAt: number) {
    if (memory.size >= MEMORY_MAX && !memory.has(key)) {
      for (const [old, entry] of memory) if (entry.endsAt <= Date.now()) memory.delete(old);
      if (memory.size >= MEMORY_MAX) memory.clear();
    }
    memory.set(key, { count, endsAt });
    return count;
  }

  return {
    /** Counts one action. Gives 0 when it is allowed, or the seconds to wait. */
    async take(name: LimitName, who: string): Promise<number> {
      const { max, seconds } = LIMITS[name];
      // The clock is cut into windows. Each window has its own key and starts at zero.
      const now = Date.now();
      const window = Math.floor(now / (seconds * 1000));
      const endsAt = (window + 1) * seconds * 1000;
      const wait = Math.max(1, Math.ceil((endsAt - now) / 1000));
      const key = `limit:${name}:${who}:${window}`;
      const known = () => memory.get(key)?.count ?? 0;

      if (known() >= max) return wait;
      let count: number;
      try {
        if (!redis) throw new Error("No Redis");
        const shared = await redis.increment(key, seconds);
        count = remember(key, Math.max(shared, known()), endsAt);
      } catch {
        count = remember(key, known() + 1, endsAt);
      }
      return count > max ? wait : 0;
    },
  };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;
