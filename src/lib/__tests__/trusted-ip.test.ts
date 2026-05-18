/**
 * Verifies the `TRUST_PROXY_HEADERS` gate. Without that env var set, the
 * audit log and login rate limiter must NOT trust client-controlled proxy
 * headers — otherwise an attacker can spoof IPs by setting their own
 * `x-forwarded-for`.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getTrustedClientIp, shouldTrustProxyHeaders } from "@/lib/trusted-ip";

const ORIGINAL = process.env.TRUST_PROXY_HEADERS;

afterEach(() => {
  process.env.TRUST_PROXY_HEADERS = ORIGINAL;
});

describe("shouldTrustProxyHeaders", () => {
  it("returns false when the env var is unset, empty, or 'false'", () => {
    for (const value of ["", "false", "0", "no", "off", "  "]) {
      process.env.TRUST_PROXY_HEADERS = value;
      expect(shouldTrustProxyHeaders()).toBe(false);
    }
    delete process.env.TRUST_PROXY_HEADERS;
    expect(shouldTrustProxyHeaders()).toBe(false);
  });

  it("returns true only for explicit truthy flags", () => {
    for (const value of ["1", "true", "TRUE", "yes", "on"]) {
      process.env.TRUST_PROXY_HEADERS = value;
      expect(shouldTrustProxyHeaders()).toBe(true);
    }
  });
});

describe("getTrustedClientIp", () => {
  it("returns null for forwarded headers when proxy trust is disabled", () => {
    process.env.TRUST_PROXY_HEADERS = "false";
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4",
      "x-real-ip": "5.6.7.8",
      "cf-connecting-ip": "9.10.11.12",
    });

    // Even though every spoofable header is set, the helper must refuse to
    // return any of them while we can't verify the upstream proxy.
    expect(getTrustedClientIp(headers)).toBeNull();
  });

  it("returns the first x-forwarded-for entry when proxy trust is enabled", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4, 10.0.0.1",
    });

    expect(getTrustedClientIp(headers)).toBe("1.2.3.4");
  });

  it("falls back through x-real-ip and cf-connecting-ip", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    const realIp = new Headers({ "x-real-ip": "5.6.7.8" });
    const cfIp = new Headers({ "cf-connecting-ip": "9.10.11.12" });

    expect(getTrustedClientIp(realIp)).toBe("5.6.7.8");
    expect(getTrustedClientIp(cfIp)).toBe("9.10.11.12");
  });

  it("supports plain header records, not just the Headers class", () => {
    // Node's `req.headers` always uses lowercase keys, which matches how
    // login-rate-limit / audit pass values in here.
    process.env.TRUST_PROXY_HEADERS = "true";
    expect(
      getTrustedClientIp({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }),
    ).toBe("1.2.3.4");
    expect(
      getTrustedClientIp({ "x-real-ip": ["5.6.7.8", "9.10.11.12"] }),
    ).toBe("5.6.7.8");
  });

  it("returns null when no proxy headers are present even with trust enabled", () => {
    process.env.TRUST_PROXY_HEADERS = "true";
    expect(getTrustedClientIp(new Headers())).toBeNull();
    expect(getTrustedClientIp(undefined)).toBeNull();
  });
});

describe("getLoginClientIp (regression for audit + login parity)", () => {
  beforeEach(() => {
    process.env.TRUST_PROXY_HEADERS = "false";
  });

  it("returns 'unknown' when proxy headers cannot be trusted, regardless of headers", async () => {
    const { getLoginClientIp } = await import("@/lib/login-rate-limit");
    const req = {
      headers: {
        "x-forwarded-for": "1.2.3.4",
        "x-real-ip": "5.6.7.8",
      },
    };
    expect(getLoginClientIp(req)).toBe("unknown");
  });
});
