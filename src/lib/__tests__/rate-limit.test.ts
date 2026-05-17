import { describe, expect, it } from "vitest";

import { createInMemoryRateLimiter, rateLimitKey } from "@/lib/rate-limit";

describe("rate limiting (in-memory variant)", () => {
  it("allows requests until a scope-specific limit is reached", async () => {
    const limiter = createInMemoryRateLimiter();
    const key = rateLimitKey("unit-test", crypto.randomUUID());

    expect((await limiter.check({ key, limit: 2 })).allowed).toBe(true);
    expect((await limiter.check({ key, limit: 2 })).allowed).toBe(true);
    expect((await limiter.check({ key, limit: 2 })).allowed).toBe(false);
  });

  it("resets buckets after their window expires", async () => {
    let currentTime = 0;
    const limiter = createInMemoryRateLimiter({ now: () => currentTime });
    const key = rateLimitKey("unit-test", crypto.randomUUID());

    expect((await limiter.check({ key, limit: 1, windowMs: 1_000 })).allowed).toBe(true);
    expect((await limiter.check({ key, limit: 1, windowMs: 1_000 })).allowed).toBe(false);

    currentTime += 1_001;
    expect((await limiter.check({ key, limit: 1, windowMs: 1_000 })).allowed).toBe(true);
  });

  it("scopes buckets per key so unrelated callers are not throttled", async () => {
    const limiter = createInMemoryRateLimiter();

    expect(
      (await limiter.check({ key: rateLimitKey("a", "alice"), limit: 1 })).allowed,
    ).toBe(true);
    expect(
      (await limiter.check({ key: rateLimitKey("a", "bob"), limit: 1 })).allowed,
    ).toBe(true);
  });
});
