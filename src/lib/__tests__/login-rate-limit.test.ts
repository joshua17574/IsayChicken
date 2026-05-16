import { describe, expect, it } from "vitest";

import {
  buildLoginAttemptKey,
  createLoginRateLimiter,
  getLoginClientIp,
} from "@/lib/login-rate-limit";

describe("login rate limiting", () => {
  it("allows attempts up to the configured limit and blocks the next attempt", () => {
    let now = 1_000;
    const limiter = createLoginRateLimiter({
      maxAttempts: 2,
      windowMs: 60_000,
      now: () => now,
    });

    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(false);
    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(false);
    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(true);

    now += 60_001;
    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(false);
  });

  it("clears the limit after a successful login", () => {
    const limiter = createLoginRateLimiter({ maxAttempts: 1 });

    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(false);
    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(true);

    limiter.clear("user@example.com:127.0.0.1");
    expect(limiter.check("user@example.com:127.0.0.1").limited).toBe(false);
  });

  it("normalizes email and extracts the first forwarded IP", () => {
    const req = {
      headers: {
        "x-forwarded-for": "203.0.113.5, 10.0.0.1",
      },
    };

    expect(getLoginClientIp(req)).toBe("203.0.113.5");
    expect(buildLoginAttemptKey(" Admin@IsayChicken.com ", req)).toBe(
      "admin@isaychicken.com:203.0.113.5",
    );
  });
});
