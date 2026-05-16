const buckets = new Map<string, { count: number; resetAt: number }>();

type RateLimitOptions = {
  key: string;
  limit?: number;
  windowMs?: number;
};

export function checkRateLimit({ key, limit = 60, windowMs = 60_000 }: RateLimitOptions) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }
  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
  }
  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

export function rateLimitKey(scope: string, identifier: string | null | undefined) {
  return `${scope}:${identifier || "anonymous"}`;
}
