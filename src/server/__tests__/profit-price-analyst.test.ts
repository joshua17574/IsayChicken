/**
 * Tenancy regression test for getPriceAnalystReport.
 *
 * Before the multi-branch refactor, this function called Product.find({})
 * with no branchId filter, so an admin viewing branch A would silently see
 * products belonging to branch B. The fix scopes the query to the active
 * branch — these tests pin that behavior.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireUserMock = vi.fn(async () => ({
  id: "user-1",
  email: "manager@example.com",
  name: "Manager",
  role: "manager",
}));
const dbConnectMock = vi.fn(async () => {});
const getActiveBranchIdMock = vi.fn(async () => "branch-1");

vi.mock("@/lib/auth", () => ({ requireUser: requireUserMock }));
vi.mock("@/lib/mongodb", () => ({ dbConnect: dbConnectMock }));
vi.mock("@/lib/branch", () => ({ getActiveBranchId: getActiveBranchIdMock }));
vi.mock("@/lib/date-range", () => ({
  toUtcDateRange: (start: string, end: string) => ({
    $gte: new Date(`${start}T00:00:00.000Z`),
    $lte: new Date(`${end}T23:59:59.999Z`),
  }),
}));

const saleAggregateMock = vi.fn(async () => [] as unknown[]);
const productFindMock = vi.fn();

vi.mock("@/models/Sale", () => ({
  default: { aggregate: saleAggregateMock },
}));
vi.mock("@/models/Product", () => ({
  default: { find: productFindMock },
}));

beforeEach(() => {
  vi.clearAllMocks();
  requireUserMock.mockResolvedValue({
    id: "user-1",
    email: "manager@example.com",
    name: "Manager",
    role: "manager",
  });
  saleAggregateMock.mockResolvedValue([]);
  productFindMock.mockImplementation(() => ({
    sort: () => ({ lean: async () => [] }),
  }));
});

async function loadPriceAnalyst() {
  const mod = await import("@/server/profit-price-analyst");
  return mod.getPriceAnalystReport;
}

describe("getPriceAnalystReport tenancy", () => {
  it("scopes Product.find to the active branch via getActiveBranchId", async () => {
    getActiveBranchIdMock.mockResolvedValueOnce("branch-42");
    const getPriceAnalystReport = await loadPriceAnalyst();

    await getPriceAnalystReport({
      startDate: "2025-05-01",
      endDate: "2025-05-31",
    });

    expect(getActiveBranchIdMock).toHaveBeenCalled();
    expect(productFindMock).toHaveBeenCalledTimes(1);
    const firstCall = productFindMock.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [filter] = firstCall!;
    expect(filter).toMatchObject({ branchId: "branch-42" });
  });

  it("returns empty report for invalid date filters without hitting Product.find", async () => {
    const getPriceAnalystReport = await loadPriceAnalyst();

    const result = await getPriceAnalystReport({
      startDate: "nope",
      endDate: "2025-05-31",
    });

    expect(result.rows).toHaveLength(0);
    expect(productFindMock).not.toHaveBeenCalled();
  });
});
