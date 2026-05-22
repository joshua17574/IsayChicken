import { describe, expect, it } from "vitest";

import { PERMISSIONS, canAccessPermission } from "@/lib/permissions";

describe("role permissions", () => {
  it("allows admins to perform every protected operation", () => {
    for (const permission of Object.values(PERMISSIONS)) {
      expect(canAccessPermission("admin", permission)).toBe(true);
    }
  });

  it("scopes manager and cashier to their allowed operations", () => {
    expect(canAccessPermission("manager", PERMISSIONS.VIEW_REPORTS)).toBe(true);
    expect(canAccessPermission("manager", PERMISSIONS.MANAGE_INVENTORY)).toBe(
      true,
    );
    expect(canAccessPermission("manager", PERMISSIONS.MANAGE_USERS)).toBe(
      false,
    );
    expect(canAccessPermission("cashier", PERMISSIONS.VIEW_PRODUCTS)).toBe(
      true,
    );
    expect(canAccessPermission("cashier", PERMISSIONS.VIEW_REPORTS)).toBe(
      false,
    );
    expect(canAccessPermission("cashier", PERMISSIONS.MANAGE_INVENTORY)).toBe(
      false,
    );
  });

  it("denies all permissions to null/undefined roles", () => {
    for (const permission of Object.values(PERMISSIONS)) {
      expect(canAccessPermission(null, permission)).toBe(false);
      expect(canAccessPermission(undefined, permission)).toBe(false);
    }
  });
});
