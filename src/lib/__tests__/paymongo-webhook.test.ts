import crypto from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  computePaymongoSignature,
  parsePaymongoSignatureHeader,
  verifyPaymongoSignature,
} from "@/lib/paymongo-webhook";

const SECRET = "whsec_test_supersecret";

function signedHeader(
  body: string,
  secret: string = SECRET,
  timestamp: number = Math.floor(Date.now() / 1000),
  { mode = "test" }: { mode?: "test" | "live" | "both" } = {},
) {
  const sig = computePaymongoSignature(timestamp, body, secret);
  if (mode === "live") return `t=${timestamp},li=${sig}`;
  if (mode === "both") return `t=${timestamp},te=${sig},li=${sig}`;
  return `t=${timestamp},te=${sig}`;
}

describe("parsePaymongoSignatureHeader", () => {
  it("parses a well-formed header", () => {
    const parsed = parsePaymongoSignatureHeader("t=12345,te=abc,li=def");
    expect(parsed).toEqual({
      timestamp: 12345,
      testSignature: "abc",
      liveSignature: "def",
    });
  });

  it("returns null for missing or empty headers", () => {
    expect(parsePaymongoSignatureHeader(null)).toBeNull();
    expect(parsePaymongoSignatureHeader("")).toBeNull();
  });

  it("returns null when the timestamp segment is missing", () => {
    expect(parsePaymongoSignatureHeader("te=abc,li=def")).toBeNull();
  });

  it("returns null when the timestamp segment is not numeric", () => {
    expect(parsePaymongoSignatureHeader("t=not-a-number,te=abc")).toBeNull();
  });

  it("ignores segments without an `=` separator", () => {
    const parsed = parsePaymongoSignatureHeader("t=12345,garbage,te=abc");
    expect(parsed).toEqual({
      timestamp: 12345,
      testSignature: "abc",
      liveSignature: null,
    });
  });
});

describe("verifyPaymongoSignature", () => {
  const rawBody = JSON.stringify({ data: { id: "evt_1" } });

  it("accepts a payload signed with the test-mode secret", () => {
    const ts = 1_700_000_000;
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: signedHeader(rawBody, SECRET, ts),
      secret: SECRET,
      now: () => ts * 1000,
    });
    expect(result).toEqual({ ok: true, timestamp: ts, matchedMode: "test" });
  });

  it("accepts a payload signed with the live-mode secret", () => {
    const ts = 1_700_000_000;
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: signedHeader(rawBody, SECRET, ts, { mode: "live" }),
      secret: SECRET,
      now: () => ts * 1000,
    });
    expect(result).toEqual({ ok: true, timestamp: ts, matchedMode: "live" });
  });

  it("rejects requests with no signature header", () => {
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: null,
      secret: SECRET,
    });
    expect(result).toEqual({ ok: false, reason: "missing-header" });
  });

  it("rejects requests with a malformed signature header", () => {
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: "completely-wrong",
      secret: SECRET,
    });
    expect(result).toEqual({ ok: false, reason: "malformed-header" });
  });

  it("rejects payloads whose timestamp is outside the tolerance window (replay protection)", () => {
    const ts = 1_700_000_000;
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: signedHeader(rawBody, SECRET, ts),
      secret: SECRET,
      toleranceSeconds: 60,
      now: () => (ts + 3600) * 1000,
    });
    expect(result).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects a header that carries a valid timestamp but no `te`/`li` value", () => {
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: `t=${Math.floor(Date.now() / 1000)}`,
      secret: SECRET,
    });
    expect(result).toEqual({ ok: false, reason: "no-signature" });
  });

  it("rejects payloads signed with the wrong secret", () => {
    const ts = 1_700_000_000;
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: signedHeader(rawBody, "different-secret", ts),
      secret: SECRET,
      now: () => ts * 1000,
    });
    expect(result).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects payloads whose body has been tampered with", () => {
    const ts = 1_700_000_000;
    const header = signedHeader(rawBody, SECRET, ts);
    const result = verifyPaymongoSignature({
      rawBody: rawBody + "{tampered}",
      signatureHeader: header,
      secret: SECRET,
      now: () => ts * 1000,
    });
    expect(result).toEqual({ ok: false, reason: "mismatch" });
  });

  it("rejects signature values that are not valid hex (no buffer comparison crash)", () => {
    const ts = Math.floor(Date.now() / 1000);
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: `t=${ts},te=notvalidhex`,
      secret: SECRET,
      now: () => ts * 1000,
    });
    // 11-char != 64-char expected → mismatch (length check rejects before hex parse).
    expect(result.ok).toBe(false);
  });

  it("does not leak signature equality through length-based shortcuts (sanity check on timingSafeEqual usage)", () => {
    const ts = Math.floor(Date.now() / 1000);
    const sameLengthButWrong = "0".repeat(64);
    const result = verifyPaymongoSignature({
      rawBody,
      signatureHeader: `t=${ts},te=${sameLengthButWrong}`,
      secret: SECRET,
      now: () => ts * 1000,
    });
    expect(result).toEqual({ ok: false, reason: "mismatch" });
  });
});

describe("computePaymongoSignature", () => {
  it("matches a known SHA-256 HMAC vector", () => {
    const ts = 1_700_000_000;
    const body = `{"hello":"world"}`;
    const expected = crypto
      .createHmac("sha256", SECRET)
      .update(`${ts}.${body}`)
      .digest("hex");
    expect(computePaymongoSignature(ts, body, SECRET)).toBe(expected);
  });
});
