export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window, per-key limiter held in memory. Good enough to blunt abuse of the AI quota on a
 * single instance; a multi-instance deployment would back this with Redis.
 */
export class RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  check(key: string): RateLimitDecision {
    const time = this.now();
    const current = this.windows.get(key);
    if (!current || time - current.start >= this.windowMs) {
      this.windows.set(key, { start: time, count: 1 });
      this.prune(time);
      return { allowed: true, remaining: this.limit - 1, retryAfterSeconds: 0 };
    }
    if (current.count >= this.limit) {
      return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil((current.start + this.windowMs - time) / 1000) };
    }
    current.count += 1;
    return { allowed: true, remaining: this.limit - current.count, retryAfterSeconds: 0 };
  }

  private prune(time: number): void {
    if (this.windows.size < 5000) return;
    for (const [key, window] of this.windows) if (time - window.start >= this.windowMs) this.windows.delete(key);
  }
}
