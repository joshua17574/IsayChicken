// Centralized role-based permission definitions
// Single source of truth for all server-side access control

import type { Role } from "@/lib/constants";

/**
 * Granular permission keys for all sensitive operations.
 * Used by requirePermission() to enforce server-side access control.
 */
export const PERMISSIONS = {
  // Report permissions
  VIEW_REPORTS: "view_reports",

  // Inventory permissions
  VIEW_INVENTORY_LOGS: "view_inventory_logs",
  MANAGE_INVENTORY: "manage_inventory",

  // Product permissions
  VIEW_PRODUCTS: "view_products",
  MANAGE_PRODUCTS: "manage_products",

  // User/employee permissions
  MANAGE_USERS: "manage_users",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Role-to-permission mapping.
 * admin always has every permission (enforced in canAccessPermission).
 * Only non-admin roles need to be listed here.
 */
const ROLE_PERMISSIONS: Record<Exclude<Role, "admin">, Permission[]> = {
  manager: [
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_INVENTORY_LOGS,
    PERMISSIONS.MANAGE_INVENTORY,
    PERMISSIONS.VIEW_PRODUCTS,
    PERMISSIONS.MANAGE_PRODUCTS,
  ],
  cashier: [PERMISSIONS.VIEW_PRODUCTS],
};

/**
 * Returns true if the given role has the specified permission.
 * Admins always pass. Null/undefined roles always fail.
 */
export function canAccessPermission(
  role: Role | undefined | null,
  permission: Permission,
): boolean {
  if (!role) return false;
  if (role === "admin") return true;
  return ROLE_PERMISSIONS[role as Exclude<Role, "admin">]?.includes(permission) ?? false;
}


