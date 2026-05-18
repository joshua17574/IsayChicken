/**
 * Unit tests for the `markOrderPaid` and `updateOrderStatus` server actions.
 *
 * The mutation's interesting branching lives around:
 *  - rate-limiting per user
 *  - permission gating
 *  - payment status computed from `amountReceived` vs `total`
 *  - whether a Payment row is created (only when the order ends up paid)
 *  - audit logging payload before/after
 *
 * Each test stubs the heavy collaborators so we can assert that logic
 * deterministically.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const auditMock = vi.fn(async () => {});
const checkRateLimitMock = vi.fn(async () => ({ allowed: true, remaining: 60 }));
const requirePermissionMock = vi.fn(async () => ({
  id: "user-1",
  email: "manager@example.com",
  name: "Manager",
  role: "manager",
}));
const dbConnectMock = vi.fn(async () => {});
const getActiveBranchIdMock = vi.fn(async () => "branch-1");
const revalidatePathMock = vi.fn(() => {});

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("@/lib/auth", () => ({ requirePermission: requirePermissionMock }));
vi.mock("@/lib/audit", () => ({ logAudit: auditMock }));
vi.mock("@/lib/branch", () => ({ getActiveBranchId: getActiveBranchIdMock }));
vi.mock("@/lib/mongodb", () => ({ dbConnect: dbConnectMock }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: checkRateLimitMock,
  rateLimitKey: (scope: string, userId: string | null | undefined) =>
    `${scope}:${userId ?? "anon"}`,
}));

const orderFindOneMock = vi.fn();
const paymentCreateMock = vi.fn(async () => undefined);

vi.mock("@/models/Order", () => ({
  default: { findOne: orderFindOneMock },
}));
vi.mock("@/models/Payment", () => ({
  default: { create: paymentCreateMock },
}));

vi.mock("@/lib/serializers", () => ({
  serializeOrder: (doc: Record<string, unknown>) => doc,
}));

function buildOrderDoc(overrides: Record<string, unknown> = {}) {
  const doc = {
    _id: "order-1",
    orderNumber: "ORD-1",
    status: "pending" as string,
    paymentStatus: "unpaid" as string,
    paymentMethod: undefined as string | undefined,
    amountReceived: 0,
    change: 0,
    total: 13_440,
    save: vi.fn(async function (this: Record<string, unknown>) {
      return this;
    }),
    toObject() {
      return { ...doc };
    },
    ...overrides,
  };
  return doc;
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimitMock.mockResolvedValue({ allowed: true, remaining: 60 });
  requirePermissionMock.mockResolvedValue({
    id: "user-1",
    email: "manager@example.com",
    name: "Manager",
    role: "manager",
  });
});

async function loadActions() {
  const mod = await import("@/server/orders-transitions");
  return mod;
}

describe("markOrderPaid", () => {
  it("rate-limits the caller and skips the DB lookup", async () => {
    checkRateLimitMock.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    const { markOrderPaid } = await loadActions();

    const result = await markOrderPaid("order-1", "cash", 13_440);

    expect(result).toEqual({
      ok: false,
      error: "Too many requests. Please wait and try again.",
    });
    expect(orderFindOneMock).not.toHaveBeenCalled();
  });

  it("returns a not-found error when no order matches the branch", async () => {
    orderFindOneMock.mockResolvedValueOnce(null);
    const { markOrderPaid } = await loadActions();

    const result = await markOrderPaid("order-missing", "cash", 13_440);

    expect(result).toEqual({ ok: false, error: "Order not found" });
    expect(paymentCreateMock).not.toHaveBeenCalled();
  });

  it("marks the order paid and creates a Payment row when fully covered", async () => {
    const doc = buildOrderDoc();
    orderFindOneMock.mockResolvedValueOnce(doc);
    const { markOrderPaid } = await loadActions();

    const result = await markOrderPaid("order-1", "cash", 14_000);

    expect(result.ok).toBe(true);
    expect(doc.paymentMethod).toBe("cash");
    expect(doc.amountReceived).toBe(14_000);
    expect(doc.change).toBe(560);
    expect(doc.paymentStatus).toBe("paid");
    expect(doc.save).toHaveBeenCalledTimes(1);
    expect(paymentCreateMock).toHaveBeenCalledWith({
      orderId: "order-1",
      method: "cash",
      amount: 14_000,
      branchId: "branch-1",
    });
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "order.payment_update" }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/orders");
    expect(revalidatePathMock).toHaveBeenCalledWith("/orders/order-1");
  });

  it("leaves the order unpaid and skips Payment creation on partial tender", async () => {
    const doc = buildOrderDoc();
    orderFindOneMock.mockResolvedValueOnce(doc);
    const { markOrderPaid } = await loadActions();

    const result = await markOrderPaid("order-1", "gcash", 5_000);

    expect(result.ok).toBe(true);
    expect(doc.paymentStatus).toBe("unpaid");
    expect(doc.change).toBe(0);
    expect(paymentCreateMock).not.toHaveBeenCalled();
  });

  it("returns an actionError when the underlying save throws", async () => {
    const doc = buildOrderDoc();
    doc.save = vi.fn(async () => {
      throw new Error("db failure");
    });
    orderFindOneMock.mockResolvedValueOnce(doc);
    const { markOrderPaid } = await loadActions();

    const result = await markOrderPaid("order-1", "cash", 14_000);

    expect(result).toEqual({ ok: false, error: "db failure" });
    expect(paymentCreateMock).not.toHaveBeenCalled();
  });
});

describe("updateOrderStatus", () => {
  it("rejects invalid statuses without touching the database", async () => {
    const { updateOrderStatus } = await loadActions();

    const result = await updateOrderStatus(
      "order-1",
      "unknown" as unknown as "pending",
    );

    expect(result).toEqual({ ok: false, error: "Invalid status" });
    expect(orderFindOneMock).not.toHaveBeenCalled();
  });

  it("blocks role transitions outside ORDER_STATUS_TRANSITIONS", async () => {
    requirePermissionMock.mockResolvedValueOnce({
      id: "kitchen-1",
      email: "kitchen@example.com",
      name: "Kitchen",
      role: "kitchen",
    });
    orderFindOneMock.mockResolvedValueOnce(
      buildOrderDoc({ status: "completed" }),
    );

    const { updateOrderStatus } = await loadActions();
    const result = await updateOrderStatus("order-1", "pending");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Forbidden");
    }
  });

  it("admins may bypass transition restrictions", async () => {
    requirePermissionMock.mockResolvedValueOnce({
      id: "admin-1",
      email: "admin@example.com",
      name: "Admin",
      role: "admin",
    });
    const doc = buildOrderDoc({ status: "completed" });
    orderFindOneMock.mockResolvedValueOnce(doc);

    const { updateOrderStatus } = await loadActions();
    const result = await updateOrderStatus("order-1", "pending");

    expect(result.ok).toBe(true);
    expect(doc.save).toHaveBeenCalledTimes(1);
    expect(doc.status).toBe("pending");
  });

  it("auto-marks an order paid when status moves to completed with sufficient tender", async () => {
    // Manager → ready → completed is an allowed transition per ORDER_STATUS_TRANSITIONS.
    const doc = buildOrderDoc({
      status: "ready",
      paymentMethod: "cash",
      amountReceived: 14_000,
      total: 13_440,
    });
    orderFindOneMock.mockResolvedValueOnce(doc);

    const { updateOrderStatus } = await loadActions();
    const result = await updateOrderStatus("order-1", "completed");

    expect(result.ok).toBe(true);
    expect(doc.paymentStatus).toBe("paid");
  });
});
