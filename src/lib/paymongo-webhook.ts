import crypto from "node:crypto";

/**
 * PayMongo signs each webhook with a `Paymongo-Signature` header of the form
 *   `t=<unix_seconds>,te=<test_mode_hmac>,li=<live_mode_hmac>`
 *
 * The HMAC is SHA-256 of `<timestamp>.<raw_request_body>` keyed by the
 * webhook signing secret (see https://developers.paymongo.com/docs/setup-webhooks).
 * We compare with a constant-time check to avoid leaking signature bytes
 * through timing side channels.
 */

const DEFAULT_TOLERANCE_SECONDS = 300;

export type PaymongoSignatureParts = {
  timestamp: number;
  testSignature: string | null;
  liveSignature: string | null;
};

export function parsePaymongoSignatureHeader(
  header: string | null | undefined,
): PaymongoSignatureParts | null {
  if (!header) return null;
  const parts: Record<string, string> = {};
  for (const segment of header.split(",")) {
    const idx = segment.indexOf("=");
    if (idx <= 0) continue;
    const key = segment.slice(0, idx).trim();
    const value = segment.slice(idx + 1).trim();
    if (!key || !value) continue;
    parts[key] = value;
  }

  const rawTimestamp = parts["t"];
  if (!rawTimestamp) return null;
  const timestamp = Number(rawTimestamp);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;

  return {
    timestamp,
    testSignature: parts["te"] ?? null,
    liveSignature: parts["li"] ?? null,
  };
}

export function computePaymongoSignature(
  timestamp: number,
  rawBody: string,
  secret: string,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let bufferA: Buffer;
  let bufferB: Buffer;
  try {
    bufferA = Buffer.from(a, "hex");
    bufferB = Buffer.from(b, "hex");
  } catch {
    return false;
  }
  if (bufferA.length === 0 || bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

export type VerifyPaymongoSignatureOptions = {
  rawBody: string;
  signatureHeader: string | null | undefined;
  secret: string;
  toleranceSeconds?: number;
  now?: () => number;
};

export type VerifyPaymongoSignatureResult =
  | { ok: true; timestamp: number; matchedMode: "test" | "live" }
  | {
      ok: false;
      reason:
        | "missing-header"
        | "malformed-header"
        | "expired"
        | "no-signature"
        | "mismatch";
    };

export function verifyPaymongoSignature({
  rawBody,
  signatureHeader,
  secret,
  toleranceSeconds = DEFAULT_TOLERANCE_SECONDS,
  now = Date.now,
}: VerifyPaymongoSignatureOptions): VerifyPaymongoSignatureResult {
  if (!signatureHeader) return { ok: false, reason: "missing-header" };
  const parsed = parsePaymongoSignatureHeader(signatureHeader);
  if (!parsed) return { ok: false, reason: "malformed-header" };

  const nowSeconds = Math.floor(now() / 1000);
  if (Math.abs(nowSeconds - parsed.timestamp) > toleranceSeconds) {
    return { ok: false, reason: "expired" };
  }

  if (!parsed.testSignature && !parsed.liveSignature) {
    return { ok: false, reason: "no-signature" };
  }

  const expected = computePaymongoSignature(parsed.timestamp, rawBody, secret);
  if (parsed.testSignature && safeEqualHex(expected, parsed.testSignature)) {
    return { ok: true, timestamp: parsed.timestamp, matchedMode: "test" };
  }
  if (parsed.liveSignature && safeEqualHex(expected, parsed.liveSignature)) {
    return { ok: true, timestamp: parsed.timestamp, matchedMode: "live" };
  }
  return { ok: false, reason: "mismatch" };
}
