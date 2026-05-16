import { beforeEach, describe, expect, it, vi } from "vitest";

describe("mongodb transaction helper", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("@/lib/mongodb", () => ({
      dbConnect: vi.fn().mockResolvedValue({}),
    }));
  });

  it("runs without a session when MongoDB does not support transactions", async () => {
    const startSession = vi.fn();
    vi.doMock("mongoose", () => ({
      default: {
        connection: {
          db: {
            admin: () => ({
              command: vi.fn().mockResolvedValue({}),
            }),
          },
        },
        startSession,
      },
    }));

    const { withOptionalTransaction } = await import(
      "@/lib/mongodb-transaction"
    );
    const result = await withOptionalTransaction(async (session) => {
      expect(session).toBeNull();
      return "ok";
    });

    expect(result).toBe("ok");
    expect(startSession).not.toHaveBeenCalled();
  });

  it("runs inside a session when MongoDB supports transactions", async () => {
    const session = {
      withTransaction: vi.fn(async (callback: () => Promise<void>) => {
        await callback();
      }),
      endSession: vi.fn(),
    };
    vi.doMock("mongoose", () => ({
      default: {
        connection: {
          db: {
            admin: () => ({
              command: vi.fn().mockResolvedValue({ setName: "rs0" }),
            }),
          },
        },
        startSession: vi.fn().mockResolvedValue(session),
      },
    }));

    const { withOptionalTransaction } = await import(
      "@/lib/mongodb-transaction"
    );
    const result = await withOptionalTransaction(async (activeSession) => {
      expect(activeSession).toBe(session);
      return "ok";
    });

    expect(result).toBe("ok");
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it("only includes session options when a session exists", async () => {
    vi.doMock("mongoose", () => ({
      default: { connection: {} },
    }));
    const { sessionOptions } = await import("@/lib/mongodb-transaction");
    const session = { id: "session" } as never;

    expect(sessionOptions(null)).toBeUndefined();
    expect(sessionOptions(session)).toEqual({ session });
  });
});
