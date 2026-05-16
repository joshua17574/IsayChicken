// Centralized role-based permission definitions
// Single source of truth for all server-side access control

import type { Role } from "@/lib/constants";

/**
 * Granular permission keys for all sensitive operations.
 * Used by requirePermission() to enforce server-side access control.
 */
export const PERMISSIONS = {
  // Order permissions
  VIEW_ORDERS: "view_orders",
  CREATE_ORDER: "create_order",
  EDIT_ORDER: "edit_order",
  CANCEL_ORDER: "cancel_order",
  MARK_PAID: "mark_paid",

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

  // Settings permissions
  MANAGE_SETTINGS: "manage_settings",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Role-to-permission mapping.
 * admin always has every permission (enforced in canAccessPermission).
 * Only non-admin roles need to be listed here.
 */
const ROLE_PERMISSIONS: Record<Exclude<Role, "admin">, Permission[]> = {
  manager: [
    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.EDIT_ORDER,
    PERMISSIONS.CANCEL_ORDER,
    PERMISSIONS.MARK_PAID,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_INVENTORY_LOGS,
    PERMISSIONS.MANAGE_INVENTORY,
    PERMISSIONS.VIEW_PRODUCTS,
    PERMISSIONS.MANAGE_PRODUCTS,
    PERMISSIONS.MANAGE_USERS,
  ],
  cashier: [
    PERMISSIONS.VIEW_ORDERS,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.EDIT_ORDER,
    PERMISSIONS.MARK_PAID,
    PERMISSIONS.VIEW_PRODUCTS,
  ],
  kitchen: [
    PERMISSIONS.VIEW_ORDERS,
    // Kitchen can only advance status in the prep flow (pending->preparing->ready)
    // Cancel/complete are NOT in this list -- enforced via ORDER_STATUS_TRANSITIONS
    PERMISSIONS.EDIT_ORDER,
  ],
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

/**
 * Valid order status transitions per role.
 *
 * Kitchen:  can only advance the prep flow -- pending->preparing, preparing->ready.
 * Cashier:  POS workflow -- can complete or cancel from any active state.
 * Manager:  full control over all transitions.
 * Admin:    always unrestricted (handled separately in the action).
 */
export const ORDER_STATUS_TRANSITIONS: Record<
  Exclude<Role, "admin">,
  Partial<Record<string, string[]>>
> = {
  manager: {
    pending: ["preparing", "cancelled"],
    preparing: ["ready", "cancelled"],
    ready: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
  },
  cashier: {
    pending: ["completed", "cancelled"],
    preparing: ["completed", "cancelled"],
    ready: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
  },
  kitchen: {
    pending: ["preparing"],
    preparing: ["ready"],
    ready: [],
    completed: [],
    cancelled: [],
  },
};