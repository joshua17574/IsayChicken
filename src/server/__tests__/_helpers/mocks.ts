import { vi } from "vitest";

/**
 * Shared cross-cutting mocks for the server-action integration tests.
 *
 * The seven server modules under test (`products`, `slicing`, `profit`,
 * `sales`, `purchases`, `deliveries`, `productionRuns`) all sit on top of
 * the same handful of side-effecting helpers: `requireUser`, `logAudit`,
 * `getActiveBranchId`, `revalidatePath`, the rate-limiter, and the
 * `dbConnect` / `withOptionalTransaction` wrappers. None of those are the
 * subject under test — they're either tested in their own files or owned
 * by Next.js/Mongo themselves — so we stub them once here and reuse the
 * same mock instances across every test file.
 *
 * Test files must import this module BEFORE importing the server module
 * they exercise so the `vi.mock` calls below register before the target
 * module is evaluated. A static `import "./_helpers/mocks"` at the top of
 * the test file is sufficient.
 */

export const TEST_USER = {
  id: "507f1f77bcf86cd799439011",
  email: "tester@example.com",
  name: "Admin Tester",
  username: "admin",
  role: "admin" as const,
  branchId: "main",
  allowedBranchIds: ["main"],
  forcePasswordChange: false,
};

export const auditMock = vi.fn(async () => {});
export const requireUserMock = vi.fn(async () => TEST_USER);
export const checkRateLimitMock = vi.fn(async () => ({
  allowed: true,
  remaining: 99,
  resetAt: Date.now() + 60_000,
}));
export const revalidatePathMock = vi.fn(() => {});
export const getActiveBranchIdMock = vi.fn(async () => "main");
export const dbConnectMock = vi.fn(async () => {});

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) =>
    (revalidatePathMock as (...a: unknown[]) => void)(...args),
}));

vi.mock("@/lib/auth", () => ({
  requireUser: (...args: unknown[]) =>
    (requireUserMock as (...a: unknown[]) => Promise<typeof TEST_USER>)(...args),
}));

vi.mock("@/lib/audit", () => ({
  logAudit: (...args: unknown[]) =>
    (auditMock as (...a: unknown[]) => Promise<void>)(...args),
}));

vi.mock("@/lib/branch", () => ({
  getActiveBranchId: (...args: unknown[]) =>
    (getActiveBranchIdMock as (...a: unknown[]) => Promise<string>)(...args),
  DEFAULT_BRANCH_ID: "main",
  BRANCH_COOKIE: "isay_branch",
  canActInBranch: () => true,
}));

vi.mock("@/lib/mongodb", () => ({
  dbConnect: (...args: unknown[]) =>
    (dbConnectMock as (...a: unknown[]) => Promise<void>)(...args),
  isDbConfigured: async () => true,
  isDbAvailable: async () => true,
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: (...args: unknown[]) =>
    (checkRateLimitMock as (...a: unknown[]) => Promise<{
      allowed: boolean;
      remaining: number;
      resetAt: number;
    }>)(...args),
  rateLimitKey: (scope: string, userId: string | null | undefined) =>
    `${scope}:${userId ?? "anon"}`,
}));

vi.mock("@/lib/mongodb-transaction", () => ({
  withOptionalTransaction: async <T>(
    work: (session: null) => Promise<T>,
  ): Promise<T> => {
    return work(null);
  },
  sessionOptions: () => ({}),
}));

export function installServerActionMocks(): void {
  // Calling this function from a test file ensures this module is treated
  // as a value-bearing import (TypeScript will keep the side-effect import
  // even with `isolatedModules` flags). The actual mocking happens at
  // module-evaluation time above.
}

export function resetServerActionMocks(): void {
  auditMock.mockClear();
  requireUserMock.mockClear();
  requireUserMock.mockResolvedValue(TEST_USER);
  checkRateLimitMock.mockClear();
  checkRateLimitMock.mockResolvedValue({
    allowed: true,
    remaining: 99,
    resetAt: Date.now() + 60_000,
  });
  revalidatePathMock.mockClear();
  getActiveBranchIdMock.mockClear();
  getActiveBranchIdMock.mockResolvedValue("main");
  dbConnectMock.mockClear();
}
