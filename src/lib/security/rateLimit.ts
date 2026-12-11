export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_TRACKED_KEYS = 5_000;

/**
 * Fixed-window, per-key limiter held in memory with a hard upper bound on tracked keys.
 * Good enough to blunt abuse of the AI quota on a single instance; a multi-instance deployment
 * would back this with Redis.
 */
export class RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
    private readonly maxKeys: number = MAX_TRACKED_KEYS,
  ) {}

  check(key: string): RateLimitDecision {
    const time = this.now();
    const current = this.windows.get(key);
    if (!current || time - current.start >= this.windowMs) {
      this.windows.delete(key);
      this.windows.set(key, { start: time, count: 1 });
      this.prune(time);
      return { allowed: true, limit: this.limit, remaining: this.limit - 1, retryAfterSeconds: 0 };
    }
    if (current.count >= this.limit) {
      return {
        allowed: false,
        limit: this.limit,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((current.start + this.windowMs - time) / 1000)),
      };
    }
    current.count += 1;
    return { allowed: true, limit: this.limit, remaining: this.limit - current.count, retryAfterSeconds: 0 };
  }

  private prune(time: number): void {
    if (this.windows.size <= this.maxKeys) return;
    for (const [key, window] of this.windows) {
      if (time - window.start >= this.windowMs) this.windows.delete(key);
    }
    // Evict oldest keys if all entries are still inside the active window (prevents memory DoS).
    while (this.windows.size > this.maxKeys) {
      const oldest = this.windows.keys().next().value;
      if (oldest === undefined) break;
      this.windows.delete(oldest);
    }
  }
}
