import { describe, expect, it } from "vitest";

import {
  canSee,
  getVisibleSections,
  isGroup,
  navSections,
  type NavGroup,
  type NavLink,
  type NavSection,
} from "@/components/layout/sidebar-nav";
import type { Role } from "@/lib/constants";

function collectHrefs(sections: NavSection[]): string[] {
  return sections.flatMap((section) =>
    section.items.flatMap((item) =>
      isGroup(item) ? item.children.map((c) => c.href) : [item.href],
    ),
  );
}

function collectSectionLabels(sections: NavSection[]): string[] {
  return sections.map((section) => section.label);
}

describe("sidebar nav filtering", () => {
  describe("canSee", () => {
    it("rejects users with no role", () => {
      expect(canSee(null, { roles: ["admin"] })).toBe(false);
      expect(canSee(undefined, { roles: ["admin"] })).toBe(false);
    });

    it("admins always pass even when not listed", () => {
      expect(canSee("admin", { roles: ["manager"] })).toBe(true);
      expect(canSee("admin", {})).toBe(true);
    });

    it("non-admin roles only pass when explicitly listed", () => {
      expect(canSee("manager", { roles: ["admin", "manager"] })).toBe(true);
      expect(canSee("cashier", { roles: ["admin", "manager"] })).toBe(false);
      expect(canSee("kitchen", { roles: ["admin", "manager", "kitchen"] })).toBe(
        true,
      );
    });

    it("items without a roles list are visible to any signed-in user", () => {
      expect(canSee("cashier", {})).toBe(true);
      expect(canSee("kitchen", {})).toBe(true);
    });
  });

  describe("getVisibleSections (real navSections)", () => {
    it("shows every section and link to admins", () => {
      const visible = getVisibleSections("admin");
      expect(collectSectionLabels(visible)).toEqual(
        collectSectionLabels(navSections),
      );
      expect(collectHrefs(visible).length).toBeGreaterThan(
        collectHrefs(navSections).length - 1,
      );
    });

    it("hides admin-only sections from cashiers", () => {
      const visible = getVisibleSections("cashier");
      const hrefs = collectHrefs(visible);
      // Admin-only routes must not leak into the cashier sidebar.
      expect(hrefs).not.toContain("/audit");
      expect(hrefs).not.toContain("/employees");
      // Manager-and-above routes also stay hidden.
      expect(hrefs).not.toContain("/inventory");
      expect(hrefs).not.toContain("/products");
      expect(hrefs).not.toContain("/reports");
      expect(hrefs).not.toContain("/profit/statement");
    });

    it("shows the cashier their core POS-day workflow", () => {
      const hrefs = collectHrefs(getVisibleSections("cashier"));
      expect(hrefs).toContain("/dashboard");
      expect(hrefs).toContain("/customers");
      expect(hrefs).toContain("/sales");
      expect(hrefs).toContain("/payments");
      expect(hrefs).toContain("/expenses");
    });

    it("hides revenue, reports, etc. from kitchen staff", () => {
      const visible = getVisibleSections("kitchen");
      const hrefs = collectHrefs(visible);
      expect(hrefs).not.toContain("/recipes");
      expect(hrefs).not.toContain("/production");
      expect(hrefs).not.toContain("/dashboard");
      expect(hrefs).not.toContain("/sales");
      expect(hrefs).not.toContain("/payments");
      expect(hrefs).not.toContain("/audit");
      expect(hrefs).not.toContain("/employees");
      expect(hrefs).not.toContain("/inventory");
    });

    it("drops sections that have zero visible items", () => {
      const visible = getVisibleSections("kitchen");
      const labels = collectSectionLabels(visible);
      // Kitchen has no items in any section once the production group is gone.
      expect(labels).not.toContain("Overview");
      expect(labels).not.toContain("People");
      expect(labels).not.toContain("Catalog");
      expect(labels).not.toContain("Operations");
      expect(labels).not.toContain("Revenue");
      expect(labels).not.toContain("Stock");
      expect(labels).not.toContain("Insights");
      expect(labels).not.toContain("System");
    });

    it("drops groups when none of their children are visible", () => {
      // Cashier should not see the Inventory group at all (admin/manager only).
      const cashier = getVisibleSections("cashier");
      const inventoryGroup = cashier
        .flatMap((s) => s.items)
        .find((item) => item.href === "#inventoryGroup");
      expect(inventoryGroup).toBeUndefined();
    });

    it("keeps groups visible only when at least one child is visible", () => {
      // Cashier sees the Slicing group with the children they can access.
      const cashier = getVisibleSections("cashier");
      const slicing = cashier
        .flatMap((s) => s.items)
        .find((item): item is NavGroup => item.href === "#slicingGroup");
      expect(slicing).toBeDefined();
      const childHrefs = slicing!.children.map((c: NavLink) => c.href);
      // Add Slicing is admin/manager only, so cashier should not see it.
      expect(childHrefs).toEqual([
        "/slicing/history",
        "/slicing/standard-packs",
      ]);
    });

    it("shows admin/manager the Add Slicing entry inside the Slicing group", () => {
      for (const role of ["admin", "manager"] as const) {
        const slicing = getVisibleSections(role)
          .flatMap((s) => s.items)
          .find((item): item is NavGroup => item.href === "#slicingGroup");
        expect(slicing).toBeDefined();
        const childHrefs = slicing!.children.map((c: NavLink) => c.href);
        expect(childHrefs).toContain("/slicing/new");
      }
    });

    it("returns no sections for an unauthenticated viewer", () => {
      expect(getVisibleSections(null as unknown as Role)).toEqual([]);
      expect(getVisibleSections(undefined as unknown as Role)).toEqual([]);
    });

    it("returns no sections for an unknown role", () => {
      const unknown = "guest" as unknown as Role;
      expect(getVisibleSections(unknown)).toEqual([]);
    });
  });
});
