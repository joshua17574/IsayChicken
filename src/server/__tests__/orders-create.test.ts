/**
 * Unit tests for the `createOrder` mutation server action.
 *
 * These tests stub every external collaborator (auth, Mongo, audit log,
 * rate-limiter, revalidatePath, the transaction helper) so we can assert
 * the mutation's branching behavior without needing a real database. The
 * goal is to lock down the behavioral guarantees that are easy to break
 * via refactor: rate-limiting, idempotency via `clientOrderId`, payment
 * status derivation, and cascading writes.
 */
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

const auditMock = vi.fn(async () => {});
const checkRateLimitMock = vi.fn(async () => ({ allowed: true, remaining: 30 }));
const requireUserMock = vi.fn(async () => ({
  id: "507f1f77bcf86cd799439099",
  email: "tester@example.com",
  name: "Test Cashier",
  role: "cashier",
}));
const dbConnectMock = vi.fn(async () => {});
const getActiveBranchIdMock = vi.fn(async () => "branch-1");
const revalidatePathMock = vi.fn(() => {});

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("@/lib/auth", () => ({
  requireUser: requireUserMock,
}));

vi.mock("@/lib/audit", () => ({
  logAudit: auditMock,
}));

vi.mock("@/lib/branch", () => ({
  getActiveBranchId: getActiveBranchIdMock,
}));

vi.mock("@/lib/mongodb", () => ({
  dbConnect: dbConnectMock,
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: checkRateLimitMock,
  rateLimitKey: (scope: string, userId: string | null | undefined) =>
    `${scope}:${userId ?? "anon"}`,
}));

vi.mock("@/lib/mongodb-transaction", () => ({
  withOptionalTransaction: async (run: (session: null) => Promise<void>) => {
    await run(null);
  },
  sessionOptions: () => ({}),
}));

const orderCreateMock = vi.fn();
const orderFindOneMock = vi.fn();
const productFindMock = vi.fn();
const productBulkWriteMock = vi.fn();
const inventoryLogInsertManyMock = vi.fn();
const paymentCreateMock = vi.fn();
const settingsFindOneMock = vi.fn();
const customerFindByIdAndUpdateMock = vi.fn();
const counterFindOneAndUpdateMock = vi.fn();

vi.mock("@/models/Order", () => ({
  default: {
    findOne: orderFindOneMock,
    create: orderCreateMock,
  },
}));
vi.mock("@/models/Product", () => ({
  default: {
    find: productFindMock,
    bulkWrite: productBulkWriteMock,
  },
}));
vi.mock("@/models/InventoryLog", () => ({
  default: { insertMany: inventoryLogInsertManyMock },
}));
vi.mock("@/models/Payment", () => ({
  default: { create: paymentCreateMock },
}));
vi.mock("@/models/Settings", () => ({
  default: { findOne: settingsFindOneMock },
}));
vi.mock("@/models/Customer", () => ({
  default: { findByIdAndUpdate: customerFindByIdAndUpdateMock },
}));
vi.mock("@/models/Counter", () => ({
  default: {
    findOneAndUpdate: counterFindOneAndUpdateMock,
  },
}));

vi.mock("@/lib/serializers", () => ({
  serializeOrder: (doc: Record<string, unknown>) => ({ id: "ord-1", ...doc }),
}));

const PRODUCT_ID = "507f1f77bcf86cd799439011";

function buildProductDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: PRODUCT_ID,
    name: "Chicken Meal",
    price: 12_000,
    cost: 7_000,
    stock: 5,
    available: true,
    category: "Meals",
    ...overrides,
  };
}

function buildLeanQuery<T>(result: T) {
  return { lean: vi.fn(async () => result) };
}

function buildCounterDoc(value = 1) {
  return buildLeanQuery({ key: "orderNumber:branch-1:000000", value });
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimitMock.mockResolvedValue({ allowed: true, remaining: 30 });
  requireUserMock.mockResolvedValue({
    id: "507f1f77bcf86cd799439099",
    email: "tester@example.com",
    name: "Test Cashier",
    role: "cashier",
  });
  settingsFindOneMock.mockReturnValue(
    buildLeanQuery({
      taxPercent: 12,
      paymentMethods: { cash: true, gcash: true, card: true, split: true },
    }),
  );
  productFindMock.mockReturnValue(buildLeanQuery([buildProductDoc()]));
  productBulkWriteMock.mockResolvedValue({ modifiedCount: 1 });
  counterFindOneAndUpdateMock.mockReturnValue(buildCounterDoc(1));
  inventoryLogInsertManyMock.mockResolvedValue(undefined);
  orderCreateMock.mockResolvedValue([
    {
      _id: "order-1",
      orderNumber: "ORD-TEST-0001",
      total: 13_440,
      status: "pending",
      paymentStatus: "paid",
      toObject: () => ({
        _id: "order-1",
        orderNumber: "ORD-TEST-0001",
        total: 13_440,
        status: "pending",
        paymentStatus: "paid",
      }),
    },
  ]);
  orderFindOneMock.mockResolvedValue(null);
  paymentCreateMock.mockResolvedValue(undefined);
  customerFindByIdAndUpdateMock.mockResolvedValue(undefined);
});

async function loadCreateOrder() {
  // Re-import after the vi.mock declarations are hoisted so the
  // server-only "use server" guard does not interfere with module isolation.
  const mod = await import("@/server/orders-create");
  return mod.createOrder;
}

function baseInput(overrides: Record<string, unknown> = {}) {
  return {
    items: [
      {
        productId: PRODUCT_ID,
        name: "Chicken Meal",
        price: 12_000,
        cost: 7_000,
        quantity: 1,
        note: "",
        discount: 0,
      },
    ],
    customerName: "",
    customerId: null,
    tableNumber: "",
    orderType: "dine-in" as const,
    paymentMethod: "cash" as const,
    splitPayments: [],
    amountReceived: 14_000,
    notes: "",
    discount: 0,
    taxPercent: 12,
    ...overrides,
  };
}

describe("createOrder", () => {
  it("blocks the caller when the per-user rate limit is exceeded", async () => {
    checkRateLimitMock.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    const createOrder = await loadCreateOrder();

    const result = await createOrder(baseInput());

    expect(result).toEqual({
      ok: false,
      error: "Too many order attempts. Please wait and try again.",
    });
    expect(orderCreateMock).not.toHaveBeenCalled();
    expect(dbConnectMock).not.toHaveBeenCalled();
  });

  it("returns a validation error for an empty cart instead of touching Mongo", async () => {
    const createOrder = await loadCreateOrder();

    const result = await createOrder(baseInput({ items: [] }));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.toLowerCase()).toContain("cart");
    }
    expect(orderCreateMock).not.toHaveBeenCalled();
  });

  it("returns the existing order when the same clientOrderId is replayed", async () => {
    orderFindOneMock.mockResolvedValueOnce({
      _id: "existing-order",
      orderNumber: "ORD-EXISTING",
      total: 13_440,
      toObject: () => ({
        _id: "existing-order",
        orderNumber: "ORD-EXISTING",
        total: 13_440,
      }),
    });
    const createOrder = await loadCreateOrder();

    const result = await createOrder(
      baseInput({ clientOrderId: "11111111-1111-1111-1111-111111111111" }),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toMatchObject({ orderNumber: "ORD-EXISTING" });
    }
    expect(orderCreateMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("falls back to the existing order when the unique-index race fires", async () => {
    const duplicateError = Object.assign(new Error("E11000"), {
      code: 11000,
      keyPattern: { clientOrderId: 1 },
    });
    orderCreateMock.mockRejectedValueOnce(duplicateError);
    orderFindOneMock.mockResolvedValueOnce(null);
    orderFindOneMock.mockResolvedValueOnce({
      _id: "raced-order",
      orderNumber: "ORD-RACED",
      total: 13_440,
      toObject: () => ({
        _id: "raced-order",
        orderNumber: "ORD-RACED",
        total: 13_440,
      }),
    });
    const createOrder = await loadCreateOrder();

    const result = await createOrder(
      baseInput({ clientOrderId: "22222222-2222-2222-2222-222222222222" }),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toMatchObject({ orderNumber: "ORD-RACED" });
    }
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("creates a payment row and decrements stock for a fully paid cash sale", async () => {
    const createOrder = await loadCreateOrder();

    const result = await createOrder(baseInput());

    expect(result.ok).toBe(true);
    // The stock decrement is one bulk write covering every cart item, and
    // the inventory log fans out into a single insertMany instead of N
    // separate inserts.
    expect(productBulkWriteMock).toHaveBeenCalledTimes(1);
    expect(inventoryLogInsertManyMock).toHaveBeenCalledTimes(1);
    const insertCall = inventoryLogInsertManyMock.mock.calls[0];
    if (!insertCall) {
      throw new Error("expected InventoryLog.insertMany to be invoked");
    }
    expect(insertCall[0]).toHaveLength(1);
    expect(counterFindOneAndUpdateMock).toHaveBeenCalledTimes(1);
    expect(paymentCreateMock).toHaveBeenCalledTimes(1);
    const firstCall = paymentCreateMock.mock.calls[0];
    if (!firstCall) throw new Error("expected payment.create to be invoked");
    const paymentArgs = firstCall[0];
    expect(paymentArgs).toEqual([
      expect.objectContaining({ method: "cash", amount: expect.any(Number) }),
    ]);
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "order.create" }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/orders");
  });

  it("rejects insufficient stock surfaced by the conditional update", async () => {
    // Simulate the bulkWrite filter failing for the cart item: the
    // pre-transaction snapshot still says stock=5 but the conditional update
    // returns modifiedCount=0 (e.g. a concurrent transaction beat us to it).
    productBulkWriteMock.mockResolvedValueOnce({ modifiedCount: 0 });
    const createOrder = await loadCreateOrder();

    const result = await createOrder(baseInput());

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.toLowerCase()).toContain("insufficient stock");
    }
    expect(paymentCreateMock).not.toHaveBeenCalled();
  });

  it("does not create a Payment row when the order is left unpaid", async () => {
    settingsFindOneMock.mockReturnValueOnce(
      buildLeanQuery({
        taxPercent: 0,
        paymentMethods: { cash: true, gcash: true, card: true, split: true },
      }),
    );
    productFindMock.mockReturnValueOnce(buildLeanQuery([buildProductDoc()]));
    productBulkWriteMock.mockResolvedValueOnce({ modifiedCount: 1 });
    orderCreateMock.mockResolvedValueOnce([
      {
        _id: "unpaid-order",
        orderNumber: "ORD-UNPAID",
        total: 12_000,
        status: "pending",
        paymentStatus: "unpaid",
        toObject: () => ({
          _id: "unpaid-order",
          orderNumber: "ORD-UNPAID",
          total: 12_000,
          status: "pending",
          paymentStatus: "unpaid",
        }),
      },
    ]);

    const createOrder = await loadCreateOrder();

    const result = await createOrder(
      baseInput({
        paymentMethod: undefined,
        amountReceived: 0,
        taxPercent: 0,
      }),
    );

    expect(result.ok).toBe(true);
    expect(paymentCreateMock).not.toHaveBeenCalled();
  });

  it("bumps customer totals when a customerId is supplied", async () => {
    const customerId = "507f1f77bcf86cd799439088";
    const createOrder = await loadCreateOrder();

    const result = await createOrder(baseInput({ customerId }));

    expect(result.ok).toBe(true);
    expect(customerFindByIdAndUpdateMock).toHaveBeenCalledTimes(1);
    const customerCall = customerFindByIdAndUpdateMock.mock.calls[0];
    if (!customerCall) {
      throw new Error("expected Customer.findByIdAndUpdate to be invoked");
    }
    const update = customerCall[1];
    expect(update).toMatchObject({
      $inc: { totalOrders: 1, totalSpent: expect.any(Number) },
    });
  });

  it("returns actionError when the underlying transaction throws a generic error", async () => {
    orderCreateMock.mockRejectedValueOnce(new Error("connection refused"));
    const createOrder = await loadCreateOrder();

    const result = await createOrder(baseInput());

    expect(result).toEqual({ ok: false, error: "connection refused" });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

// Reference unused vars to silence noUnusedLocals in editors that scan tests.
void (orderFindOneMock satisfies Mock);
