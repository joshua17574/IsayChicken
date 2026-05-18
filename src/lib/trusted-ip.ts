/**
 * Shared "is the proxy in front of us trustworthy?" gate.
 *
 * Any caller can spoof `x-forwarded-for`, `x-real-ip`, and `cf-connecting-ip`,
 * so the app refuses to read them unless `TRUST_PROXY_HEADERS` is explicitly
 * set to a truthy value (`1`/`true`/`yes`/`on`). Without that opt-in we return
 * `null` and let callers collapse to a single bucket — honest over precise.
 */

const TRUSTED_PROXY_FLAGS = new Set(["1", "true", "yes", "on"]);

export type HeaderRecord = Record<string, string | string[] | undefined>;
export type HeaderSource = Headers | HeaderRecord | undefined;

export function shouldTrustProxyHeaders(): boolean {
  return TRUSTED_PROXY_FLAGS.has(
    (process.env.TRUST_PROXY_HEADERS ?? "").trim().toLowerCase(),
  );
}

export function readHeader(headers: HeaderSource, name: string): string | undefined {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  const value = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Resolves the client IP from proxy headers iff `TRUST_PROXY_HEADERS` is set.
 * Returns `null` when proxy headers are not trusted so callers can record
 * "unknown" instead of trusting attacker-controlled values.
 */
export function getTrustedClientIp(headers: HeaderSource): string | null {
  if (!shouldTrustProxyHeaders()) return null;
  const forwardedFor = readHeader(headers, "x-forwarded-for");
  const forwardedIp = forwardedFor?.split(",")[0]?.trim();
  return (
    forwardedIp ||
    readHeader(headers, "x-real-ip") ||
    readHeader(headers, "cf-connecting-ip") ||
    null
  );
}
