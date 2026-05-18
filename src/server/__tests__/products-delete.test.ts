/**
 * Unit tests for the `deleteProduct` mutation, focused on the cascade
 * behavior: the action must remove the product, null out references on
 * historical Orders / Sales / SliceRecords / StandardPacks, and log audit.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const auditMock = vi.fn(async () => {});
const requireUserMock = vi.fn(async () => ({
  id: "user-1",
  email: "manager@example.com",
  name: "Manager",
  role: "manager",
}));
const dbConnectMock = vi.fn(async () => {});
const getActiveBranchIdMock = vi.fn(async () => "branch-1");
const revalidatePathMock = vi.fn(() => {});

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("@/lib/auth", () => ({ requireUser: requireUserMock }));
vi.mock("@/lib/audit", () => ({ logAudit: auditMock }));
vi.mock("@/lib/branch", () => ({ getActiveBranchId: getActiveBranchIdMock }));
vi.mock("@/lib/mongodb", () => ({ dbConnect: dbConnectMock }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true, remaining: 60 })),
  rateLimitKey: (scope: string, userId: string | null | undefined) =>
    `${scope}:${userId ?? "anon"}`,
}));
vi.mock("@/lib/mongodb-transaction", () => ({
  withOptionalTransaction: async (run: (session: null) => Promise<void>) => {
    await run(null);
  },
  sessionOptions: () => ({}),
}));

const productFindOneAndDeleteMock = vi.fn();
const orderUpdateManyMock = vi.fn(async () => ({ modifiedCount: 0 }));
const saleUpdateManyMock = vi.fn(async () => ({ modifiedCount: 0 }));
const sliceRecordUpdateManyMock = vi.fn(async () => ({ modifiedCount: 0 }));
const standardPackUpdateManyMock = vi.fn(async () => ({ modifiedCount: 0 }));

vi.mock("@/models/Product", () => ({
  default: {
    findOneAndDelete: productFindOneAndDeleteMock,
    find: vi.fn(),
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    create: vi.fn(),
  },
}));
vi.mock("@/models/Order", () => ({
  default: { updateMany: orderUpdateManyMock },
}));
vi.mock("@/models/Sale", () => ({
  default: { updateMany: saleUpdateManyMock },
}));
vi.mock("@/models/SliceRecord", () => ({
  default: { updateMany: sliceRecordUpdateManyMock },
}));
vi.mock("@/models/StandardPack", () => ({
  default: { updateMany: standardPackUpdateManyMock },
}));
vi.mock("@/models/InventoryLog", () => ({
  default: { create: vi.fn() },
}));
vi.mock("@/lib/serializers", () => ({
  serializeProduct: (doc: Record<string, unknown>) => doc,
}));

const PRODUCT_ID = "507f1f77bcf86cd799439011";

beforeEach(() => {
  vi.clearAllMocks();
  requireUserMock.mockResolvedValue({
    id: "user-1",
    email: "manager@example.com",
    name: "Manager",
    role: "manager",
  });
  orderUpdateManyMock.mockResolvedValue({ modifiedCount: 0 });
  saleUpdateManyMock.mockResolvedValue({ modifiedCount: 0 });
  sliceRecordUpdateManyMock.mockResolvedValue({ modifiedCount: 0 });
  standardPackUpdateManyMock.mockResolvedValue({ modifiedCount: 0 });
});

async function loadDeleteProduct() {
  const mod = await import("@/server/products");
  return mod.deleteProduct;
}

describe("deleteProduct", () => {
  it("reports ok=true without cascading when no product matches the branch", async () => {
    productFindOneAndDeleteMock.mockResolvedValueOnce(null);
    const deleteProduct = await loadDeleteProduct();

    const result = await deleteProduct(PRODUCT_ID);

    expect(result).toEqual({ ok: true });
    expect(orderUpdateManyMock).not.toHaveBeenCalled();
    expect(saleUpdateManyMock).not.toHaveBeenCalled();
    expect(sliceRecordUpdateManyMock).not.toHaveBeenCalled();
    expect(standardPackUpdateManyMock).not.toHaveBeenCalled();
    expect(auditMock).not.toHaveBeenCalled();
  });

  it("cascades references across Orders, Sales, SliceRecord, and StandardPack", async () => {
    const deletedDoc = {
      _id: PRODUCT_ID,
      name: "Chicken Meal",
      category: "Meals",
      price: 12_000,
      stock: 5,
    };
    productFindOneAndDeleteMock.mockResolvedValueOnce(deletedDoc);

    const deleteProduct = await loadDeleteProduct();
    const result = await deleteProduct(PRODUCT_ID);

    expect(result).toEqual({ ok: true });
    expect(orderUpdateManyMock).toHaveBeenCalledWith(
      { "items.productId": PRODUCT_ID, branchId: "branch-1" },
      { $set: { "items.$[elem].productId": null } },
      { arrayFilters: [{ "elem.productId": PRODUCT_ID }] },
    );
    expect(saleUpdateManyMock).toHaveBeenCalledWith(
      { "items.productId": PRODUCT_ID },
      { $set: { "items.$[elem].productId": null } },
      { arrayFilters: [{ "elem.productId": PRODUCT_ID }] },
    );
    expect(sliceRecordUpdateManyMock).toHaveBeenCalledWith(
      { mainProduct: PRODUCT_ID },
      { $set: { mainProduct: null } },
    );
    expect(sliceRecordUpdateManyMock).toHaveBeenCalledWith(
      { slicedProduct: PRODUCT_ID },
      { $set: { slicedProduct: null } },
    );
    expect(standardPackUpdateManyMock).toHaveBeenCalledWith(
      { wholeChicken: PRODUCT_ID },
      { $set: { wholeChicken: null } },
    );
    expect(standardPackUpdateManyMock).toHaveBeenCalledWith(
      { product: PRODUCT_ID },
      { $set: { product: null } },
    );
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "product.delete",
        entity: "product",
        entityId: PRODUCT_ID,
        before: expect.objectContaining({ name: "Chicken Meal" }),
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/products");
    expect(revalidatePathMock).toHaveBeenCalledWith("/inventory");
  });

  it("returns an actionError shape when the underlying delete throws", async () => {
    productFindOneAndDeleteMock.mockRejectedValueOnce(new Error("db down"));
    const deleteProduct = await loadDeleteProduct();

    const result = await deleteProduct(PRODUCT_ID);

    expect(result).toEqual({ ok: false, error: "db down" });
    expect(orderUpdateManyMock).not.toHaveBeenCalled();
    expect(auditMock).not.toHaveBeenCalled();
  });

  it("propagates authorization failures from requireUser", async () => {
    requireUserMock.mockRejectedValueOnce(new Error("Forbidden"));
    const deleteProduct = await loadDeleteProduct();

    const result = await deleteProduct(PRODUCT_ID);

    expect(result).toEqual({ ok: false, error: "Forbidden" });
    expect(productFindOneAndDeleteMock).not.toHaveBeenCalled();
  });
});
