type RateLimitEntry = {
  count: number;
  expiresAt: number;
};

const buckets = new Map<string, RateLimitEntry>();

type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterMs: number };

const now = () => Date.now();

export const checkRateLimit = (
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult => {
  const currentTime = now();
  const existing = buckets.get(key);
  if (!existing || existing.expiresAt <= currentTime) {
    buckets.set(key, {
      count: 1,
      expiresAt: currentTime + windowMs,
    });
    return { ok: true };
  }

  if (existing.count >= limit) {
    return {
      ok: false,
      retryAfterMs: Math.max(existing.expiresAt - currentTime, 0),
    };
  }

  existing.count += 1;
  buckets.set(key, existing);
  return { ok: true };
};
