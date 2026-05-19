import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(import.meta.url));

const isProduction = process.env.NODE_ENV === "production";

// Strict default Content Security Policy. Next.js inlines a small bootstrap
// script and (for the App Router) injects style tags at runtime, so we must
// allow 'unsafe-inline' for those. The rest of the policy is deliberately
// restrictive: no remote scripts, no third-party frames, and connections are
// limited to the same origin (plus PayMongo for the payment integration).
//
// Note on PayMongo webhooks: signed webhook deliveries are *inbound*
// server-to-server requests to /api/payments/paymongo/webhook and are not
// subject to the browser's CSP. The `connect-src https://api.paymongo.com`
// allowance below covers the browser-originated `POST /v1/links` flow only.
const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "object-src 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  isProduction
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "connect-src 'self' https://api.paymongo.com",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
];

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Content-Security-Policy",
    value: cspDirectives.join("; "),
  },
];

if (isProduction) {
  // HSTS only makes sense over HTTPS. Emitting it during local HTTP development
  // would cache the directive and could lock users out of plain-HTTP localhost.
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  turbopack: {
    root: projectRoot,
  },
  allowedDevOrigins: [
    "localhost:3000",
    "127.0.0.1:3000",
    ...(process.env.NEXT_DEV_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
