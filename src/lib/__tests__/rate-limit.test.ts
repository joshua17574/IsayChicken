import { afterEach, describe, expect, it, vi } from "vitest";

import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";

describe("checkRateLimit", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests until a scope-specific limit is reached", () => {
    const key = rateLimitKey("unit-test", crypto.randomUUID());
    expect(checkRateLimit({ key, limit: 2 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2 }).allowed).toBe(false);
  });

  it("resets buckets after their window expires", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const key = rateLimitKey("unit-test", crypto.randomUUID());
    expect(checkRateLimit({ key, limit: 1, windowMs: 1_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 1, windowMs: 1_000 }).allowed).toBe(false);
    vi.advanceTimersByTime(1_001);
    expect(checkRateLimit({ key, limit: 1, windowMs: 1_000 }).allowed).toBe(true);
  });
});
