export const ROLES = ["admin", "manager", "cashier", "kitchen"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  manager: "Manager",
  cashier: "Cashier",
  kitchen: "Kitchen Staff",
};

export const ORDER_STATUSES = [
  "pending",
  "preparing",
  "ready",
  "completed",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  preparing: "Preparing",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ORDER_TYPES = ["dine-in", "takeout", "delivery"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  "dine-in": "Dine-in",
  takeout: "Takeout",
  delivery: "Delivery",
};

export const PAYMENT_METHODS = ["cash", "gcash", "card", "split"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  gcash: "GCash",
  card: "Card",
  split: "Split Payment",
};

export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INVENTORY_ACTIONS = [
  "stock-in",
  "stock-out",
  "adjustment",
  "sale",
  "waste",
  "return",
  "production-in",
  "production-out",
] as const;
export type InventoryAction = (typeof INVENTORY_ACTIONS)[number];

export const PRODUCT_TYPES = ["raw", "finished", "supply"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  raw: "Raw Material",
  finished: "Finished Good",
  supply: "Supply / Expense Item",
};

// Where a received purchase item should land in the stock-movement views.
// `bodega` covers raw materials and supplies; `grocery` covers finished goods
// sold over the counter. Persisted per line item on PurchaseBatch so the
// receiving flow knows which product to create / which view to surface.
export const PURCHASE_DESTINATIONS = ["bodega", "grocery"] as const;
export type PurchaseDestination = (typeof PURCHASE_DESTINATIONS)[number];

export const PURCHASE_DESTINATION_LABELS: Record<PurchaseDestination, string> = {
  bodega: "Bodega (raw / supply)",
  grocery: "Grocery (finished good)",
};

export function purchaseDestinationToProductType(
  destination: PurchaseDestination,
): ProductType {
  return destination === "grocery" ? "finished" : "raw";
}

export function productTypeToPurchaseDestination(
  productType: ProductType,
): PurchaseDestination {
  return productType === "finished" ? "grocery" : "bodega";
}

export const PRODUCT_UNITS = ["kilo", "piece", "pack", "bag"] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const PRODUCT_UNIT_LABELS: Record<ProductUnit, string> = {
  kilo: "Kilo",
  piece: "Piece",
  pack: "Pack",
  bag: "Bag",
};

export const PURCHASE_STATUSES = [
  "draft",
  "pending_receiving",
  "received",
  "partial",
  "cancelled",
] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  draft: "Draft",
  pending_receiving: "Pending Receiving",
  received: "Received",
  partial: "Partial",
  cancelled: "Cancelled",
};

// Operating expense categories used in the Excel Statement of Comprehensive
// Income (see CHICKEN CUTS Financial Statement). Keep this list in sync with
// the Excel template so the income statement can break expenses down by the
// same buckets the accountant uses.
export const EXPENSE_CATEGORIES = [
  "Delivery",
  "Cleaning Supplies",
  "Transportation",
  "Marinate",
  "Office Supplies",
  "Repairs & Maintenance",
  "Salaries",
  "Incentives & Allowances",
  "Other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  Delivery: "Delivery Expenses",
  "Cleaning Supplies": "Cleaning Supplies",
  Transportation: "Transportation Expense",
  Marinate: "Marinate Expense",
  "Office Supplies": "Office Supplies",
  "Repairs & Maintenance": "Repairs and Maintenance",
  Salaries: "Salaries Expense",
  "Incentives & Allowances": "Incentives and Allowances",
  Other: "Other Operating Expenses",
};

// Canonical product (chicken-cut) categories used by the Statement of
// Comprehensive Income and Price Analyst reports. Sales/products in other
// categories are bucketed under "Other" for those reports.
export const CHICKEN_CUT_CATEGORIES = [
  "C10",
  "C59",
  "C99",
  "WHOLE CHICKEN",
  "LECHON",
  "ISOL",
  "SKIN",
] as const;
export type ChickenCutCategory = (typeof CHICKEN_CUT_CATEGORIES)[number];
