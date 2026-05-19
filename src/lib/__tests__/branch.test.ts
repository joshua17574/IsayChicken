/**
 * Branch isolation primitives. These guard the multi-tenant boundary —
 * if these tests pass, a logged-in user cannot escalate into another
 * branch by tampering with the `isay_branch` cookie.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieGetMock = vi.fn();
const getCurrentUserMock = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => cookieGetMock(name),
  }),
}));
vi.mock("@/lib/auth", () => ({
  getCurrentUser: getCurrentUserMock,
}));

beforeEach(() => {
  cookieGetMock.mockReset();
  getCurrentUserMock.mockReset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("canActInBranch", () => {
  it("returns false for null/undefined subjects", async () => {
    const { canActInBranch } = await import("@/lib/branch");
    expect(canActInBranch(null, "main")).toBe(false);
    expect(canActInBranch(undefined, "main")).toBe(false);
  });

  it("admins can act in any branch regardless of branchId/allowedBranchIds", async () => {
    const { canActInBranch } = await import("@/lib/branch");
    const admin = { role: "admin", branchId: "main", allowedBranchIds: [] };
    expect(canActInBranch(admin, "other")).toBe(true);
    expect(canActInBranch(admin, "any-branch-anywhere")).toBe(true);
  });

  it("non-admin can act in their home branch", async () => {
    const { canActInBranch } = await import("@/lib/branch");
    const cashier = {
      role: "cashier",
      branchId: "branch-a",
      allowedBranchIds: [],
    };
    expect(canActInBranch(cashier, "branch-a")).toBe(true);
  });

  it("non-admin cannot act in a branch they aren't explicitly allowed in", async () => {
    const { canActInBranch } = await import("@/lib/branch");
    const cashier = {
      role: "cashier",
      branchId: "branch-a",
      allowedBranchIds: ["branch-b"],
    };
    expect(canActInBranch(cashier, "branch-c")).toBe(false);
  });

  it("non-admin can act in a branch in their allowedBranchIds", async () => {
    const { canActInBranch } = await import("@/lib/branch");
    const manager = {
      role: "manager",
      branchId: "branch-a",
      allowedBranchIds: ["branch-b"],
    };
    expect(canActInBranch(manager, "branch-b")).toBe(true);
  });

  it("falls back to DEFAULT_BRANCH_ID when branchId is missing", async () => {
    const { canActInBranch, DEFAULT_BRANCH_ID } = await import("@/lib/branch");
    const subject = { role: "kitchen", allowedBranchIds: [] };
    expect(canActInBranch(subject, DEFAULT_BRANCH_ID)).toBe(true);
    expect(canActInBranch(subject, "anything-else")).toBe(false);
  });
});

describe("getActiveBranchId", () => {
  it("returns DEFAULT_BRANCH_ID when not signed in and no cookie", async () => {
    cookieGetMock.mockReturnValue(undefined);
    getCurrentUserMock.mockResolvedValue(null);
    const { getActiveBranchId, DEFAULT_BRANCH_ID } = await import("@/lib/branch");
    expect(await getActiveBranchId()).toBe(DEFAULT_BRANCH_ID);
  });

  it("returns requested branch when not signed in (placeholder — protected by route guards)", async () => {
    cookieGetMock.mockReturnValue({ value: "anything" });
    getCurrentUserMock.mockResolvedValue(null);
    const { getActiveBranchId } = await import("@/lib/branch");
    expect(await getActiveBranchId()).toBe("anything");
  });

  it("returns user's home branch when no cookie is present", async () => {
    cookieGetMock.mockReturnValue(undefined);
    getCurrentUserMock.mockResolvedValue({
      id: "u1",
      role: "manager",
      branchId: "branch-x",
      allowedBranchIds: [],
    });
    const { getActiveBranchId } = await import("@/lib/branch");
    expect(await getActiveBranchId()).toBe("branch-x");
  });

  it("honors the cookie when user is allowed in that branch", async () => {
    cookieGetMock.mockReturnValue({ value: "branch-y" });
    getCurrentUserMock.mockResolvedValue({
      id: "u1",
      role: "manager",
      branchId: "branch-x",
      allowedBranchIds: ["branch-y"],
    });
    const { getActiveBranchId } = await import("@/lib/branch");
    expect(await getActiveBranchId()).toBe("branch-y");
  });

  it("silently collapses to user's home branch when cookie targets a disallowed branch (tamper guard)", async () => {
    cookieGetMock.mockReturnValue({ value: "branch-evil" });
    getCurrentUserMock.mockResolvedValue({
      id: "u1",
      role: "cashier",
      branchId: "branch-home",
      allowedBranchIds: [],
    });
    const { getActiveBranchId } = await import("@/lib/branch");
    expect(await getActiveBranchId()).toBe("branch-home");
  });

  it("always trusts admins via cookie", async () => {
    cookieGetMock.mockReturnValue({ value: "any-random-branch" });
    getCurrentUserMock.mockResolvedValue({
      id: "admin1",
      role: "admin",
      branchId: "main",
      allowedBranchIds: [],
    });
    const { getActiveBranchId } = await import("@/lib/branch");
    expect(await getActiveBranchId()).toBe("any-random-branch");
  });
});
