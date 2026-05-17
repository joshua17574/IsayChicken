import { dbConnect } from "@/lib/mongodb";
import mongoose, { Schema, type Model } from "mongoose";

const DEFAULT_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_LOGIN_ATTEMPTS = 10;
const TRUSTED_PROXY_HEADERS = new Set(["1", "true", "yes", "on"]);

type HeaderRecord = Record<string, string | string[] | undefined>;
type HeaderSource = { headers?: Headers | HeaderRecord };

export type LoginRateLimitResult = {
  limited: boolean;
  remaining: number;
  resetAt: number;
};

interface LoginAttemptDoc {
  key: string;
  count: number;
  resetAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LoginAttemptSchema = new Schema<LoginAttemptDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    count: { type: Number, required: true, default: 0, min: 0 },
    resetAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

const LoginAttempt: Model<LoginAttemptDoc> =
  (mongoose.models.LoginAttempt as Model<LoginAttemptDoc> | undefined) ??
  mongoose.model<LoginAttemptDoc>("LoginAttempt", LoginAttemptSchema);

function readHeader(headers: Headers | HeaderRecord | undefined, name: string) {
  if (!headers) return undefined;
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  const value = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

function shouldTrustProxyHeaders() {
  return TRUSTED_PROXY_HEADERS.has(
    (process.env.TRUST_PROXY_HEADERS ?? "").trim().toLowerCase(),
  );
}

export function getLoginClientIp(req: unknown): string {
  if (!shouldTrustProxyHeaders()) {
    // Any caller can spoof x-real-ip, x-forwarded-for, and cf-connecting-ip.
    // Without an explicit trusted-proxy declaration we refuse to read them and
    // collapse everyone to a single bucket — honest over precise.
    return "unknown";
  }

  const headers = (req as HeaderSource | undefined)?.headers;
  const forwardedFor = readHeader(headers, "x-forwarded-for");
  const forwardedIp = forwardedFor?.split(",")[0]?.trim();
  return (
    forwardedIp ||
    readHeader(headers, "x-real-ip") ||
    readHeader(headers, "cf-connecting-ip") ||
    "unknown"
  );
}

export function buildLoginAttemptKey(username: string, req: unknown): string {
  return `${username.trim().toLowerCase()}:${getLoginClientIp(req)}`;
}

export function createLoginRateLimiter({
  windowMs = DEFAULT_LOGIN_WINDOW_MS,
  maxAttempts = DEFAULT_MAX_LOGIN_ATTEMPTS,
  now = () => Date.now(),
}: {
  windowMs?: number;
  maxAttempts?: number;
  now?: () => number;
} = {}) {
  const attempts = new Map<string, { count: number; resetAt: number }>();

  function check(key: string): LoginRateLimitResult {
    const currentTime = now();
    const existing = attempts.get(key);
    const entry =
      !existing || existing.resetAt <= currentTime
        ? { count: 1, resetAt: currentTime + windowMs }
        : { count: existing.count + 1, resetAt: existing.resetAt };
    attempts.set(key, entry);

    return {
      limited: entry.count > maxAttempts,
      remaining: Math.max(0, maxAttempts - entry.count),
      resetAt: entry.resetAt,
    };
  }

  function clear(key: string) {
    attempts.delete(key);
  }

  function reset() {
    attempts.clear();
  }

  return { check, clear, reset };
}

export function createMongoLoginRateLimiter({
  windowMs = DEFAULT_LOGIN_WINDOW_MS,
  maxAttempts = DEFAULT_MAX_LOGIN_ATTEMPTS,
  now = () => Date.now(),
}: {
  windowMs?: number;
  maxAttempts?: number;
  now?: () => number;
} = {}) {
  async function check(key: string): Promise<LoginRateLimitResult> {
    await dbConnect();
    const currentTime = now();
    const resetAt = new Date(currentTime + windowMs);
    const collection = mongoose.connection.collection<LoginAttemptDoc>("loginattempts");

    const currentDate = new Date(currentTime);
    const expiredOrMissing = {
      $lte: [{ $ifNull: ["$resetAt", new Date(0)] }, currentDate],
    };

    const doc = await collection.findOneAndUpdate(
      { key },
      [
        {
          $set: {
            key,
            count: {
              $cond: [
                expiredOrMissing,
                1,
                { $add: [{ $ifNull: ["$count", 0] }, 1] },
              ],
            },
            resetAt: {
              $cond: [expiredOrMissing, resetAt, "$resetAt"],
            },
          },
        },
      ],
      { upsert: true, returnDocument: "after" },
    );

    const count = doc?.count ?? 1;
    const docResetAt = doc?.resetAt ? new Date(doc.resetAt).getTime() : resetAt.getTime();
    return {
      limited: count > maxAttempts,
      remaining: Math.max(0, maxAttempts - count),
      resetAt: docResetAt,
    };
  }

  async function clear(key: string) {
    await dbConnect();
    await LoginAttempt.deleteOne({ key });
  }

  async function reset() {
    await dbConnect();
    await LoginAttempt.deleteMany({});
  }

  return { check, clear, reset };
}

export const authLoginLimiter = createMongoLoginRateLimiter();
