const DEFAULT_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_LOGIN_ATTEMPTS = 10;

type HeaderRecord = Record<string, string | string[] | undefined>;
type HeaderSource = { headers?: Headers | HeaderRecord };

export type LoginRateLimitResult = {
  limited: boolean;
  remaining: number;
  resetAt: number;
};

type LoginAttempt = {
  count: number;
  resetAt: number;
};

function readHeader(headers: Headers | HeaderRecord | undefined, name: string) {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  const value = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

export function getLoginClientIp(req: unknown): string {
  const headers = (req as HeaderSource | undefined)?.headers;
  const forwardedFor = readHeader(headers, "x-forwarded-for");
  const realIp = readHeader(headers, "x-real-ip");
  const forwardedIp = forwardedFor?.split(",")[0]?.trim();
  return forwardedIp || realIp || "unknown";
}

export function buildLoginAttemptKey(email: string, req: unknown): string {
  return `${email.trim().toLowerCase()}:${getLoginClientIp(req)}`;
}

export function createLoginRateLimiter({
  windowMs = DEFAULT_LOGIN_WINDOW_MS,
  maxAttempts = DEFAULT_MAX_LOGIN_ATTEMPTS,
  now = () => Date.now(),
}: {
  windowMs?: number;
  maxAttempts?: number;
  now?: () => number;
} = {}) {
  const attempts = new Map<string, LoginAttempt>();

  function check(key: string): LoginRateLimitResult {
    const currentTime = now();
    const existing = attempts.get(key);

    if (!existing || existing.resetAt <= currentTime) {
      const resetAt = currentTime + windowMs;
      attempts.set(key, { count: 1, resetAt });
      return { limited: false, remaining: maxAttempts - 1, resetAt };
    }

    existing.count += 1;
    const remaining = Math.max(0, maxAttempts - existing.count);
    return {
      limited: existing.count > maxAttempts,
      remaining,
      resetAt: existing.resetAt,
    };
  }

  function clear(key: string) {
    attempts.delete(key);
  }

  function reset() {
    attempts.clear();
  }

  return { check, clear, reset };
}

export const authLoginLimiter = createLoginRateLimiter();
