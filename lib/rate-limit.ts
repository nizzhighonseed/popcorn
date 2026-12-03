// Simple in-memory fixed-window rate limiter.
//
// Suitable for a single-instance campus deployment. For multi-instance
// production deployments, swap this for a Redis-backed limiter; the call
// sites only depend on `rateLimit()`.

interface Bucket {
  count: number;
  resetAt: number;
}

const store = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket: Bucket = { count: 1, resetAt: now + windowMs };
    store.set(key, bucket);
    return {
      ok: true,
      limit,
      remaining: limit - 1,
      resetAt: bucket.resetAt,
      retryAfterSeconds: 0,
    };
  }

  existing.count += 1;
  const ok = existing.count <= limit;
  return {
    ok,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
    retryAfterSeconds: ok
      ? 0
      : Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function rateLimitFromEnv(
  action: string,
  identifier: string,
  envLimit: string
): RateLimitResult {
  const limit = Number(process.env[envLimit] || 10);
  const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
  return rateLimit(`${action}:${identifier}`, limit, windowMs);
}

/** Test helper. */
export function resetRateLimits() {
  store.clear();
}
