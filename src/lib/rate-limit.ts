import mongoose, { Schema, type Model } from "mongoose";

import { dbConnect } from "@/lib/mongodb";

const DEFAULT_LIMIT = 60;
const DEFAULT_WINDOW_MS = 60_000;

export type RateLimitOptions = {
  key: string;
  limit?: number;
  windowMs?: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

interface RateLimitDoc {
  key: string;
  count: number;
  resetAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RateLimitSchema = new Schema<RateLimitDoc>(
  {
    key: { type: String, required: true, unique: true, index: true },
    count: { type: Number, required: true, default: 0, min: 0 },
    resetAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

const RateLimit: Model<RateLimitDoc> =
  (mongoose.models.RateLimit as Model<RateLimitDoc> | undefined) ??
  mongoose.model<RateLimitDoc>("RateLimit", RateLimitSchema);

export function rateLimitKey(scope: string, identifier: string | null | undefined) {
  return `${scope}:${identifier || "anonymous"}`;
}

export async function checkRateLimit({
  key,
  limit = DEFAULT_LIMIT,
  windowMs = DEFAULT_WINDOW_MS,
}: RateLimitOptions): Promise<RateLimitResult> {
  await dbConnect();
  const now = Date.now();
  const currentDate = new Date(now);
  const resetAt = new Date(now + windowMs);
  const collection = mongoose.connection.collection<RateLimitDoc>("ratelimits");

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
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt: docResetAt,
  };
}

export async function clearRateLimit(key: string) {
  await dbConnect();
  await RateLimit.deleteOne({ key });
}

export function createInMemoryRateLimiter({
  now = () => Date.now(),
}: { now?: () => number } = {}) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  async function check({
    key,
    limit = DEFAULT_LIMIT,
    windowMs = DEFAULT_WINDOW_MS,
  }: RateLimitOptions): Promise<RateLimitResult> {
    const currentTime = now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= currentTime) {
      buckets.set(key, { count: 1, resetAt: currentTime + windowMs });
      return { allowed: true, remaining: limit - 1, resetAt: currentTime + windowMs };
    }
    if (bucket.count >= limit) {
      return { allowed: false, remaining: 0, resetAt: bucket.resetAt };
    }
    bucket.count += 1;
    return { allowed: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
  }

  function reset() {
    buckets.clear();
  }

  return { check, reset };
}
