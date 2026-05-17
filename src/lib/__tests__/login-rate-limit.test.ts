import { afterEach, beforeEach, describe, expect, it } from "vitest";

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
});

describe("getLoginClientIp", () => {
  const originalTrustEnv = process.env.TRUST_PROXY_HEADERS;
  beforeEach(() => {
    delete process.env.TRUST_PROXY_HEADERS;
  });
  afterEach(() => {
    if (originalTrustEnv === undefined) {
      delete process.env.TRUST_PROXY_HEADERS;
    } else {
      process.env.TRUST_PROXY_HEADERS = originalTrustEnv;
    }
  });

  it("ignores all proxy IP headers when TRUST_PROXY_HEADERS is unset", () => {
    const req = {
      headers: {
        "x-forwarded-for": "203.0.113.5, 10.0.0.1",
        "x-real-ip": "198.51.100.7",
        "cf-connecting-ip": "192.0.2.9",
      },
    };

    expect(getLoginClientIp(req)).toBe("unknown");
    expect(buildLoginAttemptKey(" Admin@IsayChicken.com ", req)).toBe(
      "admin@isaychicken.com:unknown",
    );
  });

  it("extracts the first forwarded IP when TRUST_PROXY_HEADERS is true", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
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

  it("falls back to x-real-ip / cf-connecting-ip only when forwarded-for is missing and proxies are trusted", () => {
    process.env.TRUST_PROXY_HEADERS = "true";

    expect(
      getLoginClientIp({ headers: { "x-real-ip": "198.51.100.7" } }),
    ).toBe("198.51.100.7");
    expect(
      getLoginClientIp({ headers: { "cf-connecting-ip": "192.0.2.9" } }),
    ).toBe("192.0.2.9");
  });
});
