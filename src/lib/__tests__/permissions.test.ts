import { describe, expect, it } from "vitest";

import { PERMISSIONS, canAccessPermission, ORDER_STATUS_TRANSITIONS } from "@/lib/permissions";

describe("role permissions", () => {
  it("allows admins to perform every protected operation", () => {
    for (const permission of Object.values(PERMISSIONS)) {
      expect(canAccessPermission("admin", permission)).toBe(true);
    }
  });

  it("prevents kitchen users from refunds, reports, payments, and inventory management", () => {
    expect(canAccessPermission("kitchen", PERMISSIONS.EDIT_ORDER)).toBe(true);
    expect(canAccessPermission("kitchen", PERMISSIONS.MARK_PAID)).toBe(false);
    expect(canAccessPermission("kitchen", PERMISSIONS.VIEW_REPORTS)).toBe(false);
    expect(canAccessPermission("kitchen", PERMISSIONS.MANAGE_INVENTORY)).toBe(false);
  });

  it("keeps cashier and kitchen order transitions scoped to their workflows", () => {
    expect(ORDER_STATUS_TRANSITIONS.cashier.pending).toEqual(["completed", "cancelled"]);
    expect(ORDER_STATUS_TRANSITIONS.cashier.ready).toEqual(["completed", "cancelled"]);
    expect(ORDER_STATUS_TRANSITIONS.kitchen.pending).toEqual(["preparing"]);
    expect(ORDER_STATUS_TRANSITIONS.kitchen.preparing).toEqual(["ready"]);
    expect(ORDER_STATUS_TRANSITIONS.kitchen.ready).toEqual([]);
  });
});
