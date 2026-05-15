/**
 * Tiny in-process TTL cache for hot aggregation results, with single-flight.
 *
 * Used by reports/dashboard. Concurrent requests for the same key share a
 * single in-flight promise so a thundering herd doesn't multiply database
 * work. After the result resolves, it's cached for the configured TTL.
 *
 * A real production deployment would use Redis or a daily-metrics
 * materialised collection. For a single Next.js node + 1M-row dataset this
 * is sufficient.
 */

type Entry<T> = {
  value: T;
  expiresAt: number;
};

const store = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export async function memoize<T>(
  key: string,
  ttlMs: number,
  factory: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = (async () => {
    try {
      const value = await factory();
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, promise);
  // Prune occasionally
  if (store.size > 256) {
    const cutoff = Date.now();
    for (const [k, v] of store) {
      if (v.expiresAt <= cutoff) store.delete(k);
    }
  }
  return promise;
}

export function invalidatePrefix(prefix: string): void {
  for (const k of Array.from(store.keys())) {
    if (k.startsWith(prefix)) store.delete(k);
  }
}
