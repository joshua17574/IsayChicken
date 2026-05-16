import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const globalWithMongoose = globalThis as typeof globalThis & {
  _mongooseCache?: unknown;
};

describe("mongodb connection helper", () => {
  beforeEach(() => {
    vi.resetModules();
    delete globalWithMongoose._mongooseCache;
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/test";
    delete process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS;
  });

  afterEach(() => {
    vi.doUnmock("mongoose");
  });

  it("resets the cached promise after a failed connection so retries can work", async () => {
    const connect = vi
      .fn()
      .mockRejectedValueOnce(new Error("first connection failed"))
      .mockResolvedValueOnce({ connection: "ok" });
    vi.doMock("mongoose", () => ({
      default: { connect },
    }));

    const { dbConnect } = await import("@/lib/mongodb");

    await expect(dbConnect()).rejects.toThrow("first connection failed");
    await expect(dbConnect()).resolves.toEqual({ connection: "ok" });
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it("uses a short default server selection timeout", async () => {
    const connect = vi.fn().mockResolvedValue({ connection: "ok" });
    vi.doMock("mongoose", () => ({
      default: { connect },
    }));

    const { dbConnect } = await import("@/lib/mongodb");

    await dbConnect();
    expect(connect).toHaveBeenCalledWith(
      "mongodb://127.0.0.1:27017/test",
      expect.objectContaining({ serverSelectionTimeoutMS: 5000 }),
    );
  });

  it("reports the database as unavailable when connection fails", async () => {
    const connect = vi.fn().mockRejectedValue(new Error("offline"));
    vi.doMock("mongoose", () => ({
      default: { connect },
    }));

    const { isDbAvailable } = await import("@/lib/mongodb");

    await expect(isDbAvailable()).resolves.toBe(false);
  });
});
