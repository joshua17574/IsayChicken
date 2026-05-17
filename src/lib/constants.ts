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
] as const;
export type InventoryAction = (typeof INVENTORY_ACTIONS)[number];

export const DEFAULT_CATEGORIES = [
  "Fried Chicken",
  "Rice Meals",
  "Burgers",
  "Snacks",
  "Drinks",
  "Add-ons",
  "Combos",
];

export const BUSINESS = {
  name: "Isay Fried Chicken",
  address: "",
  phone: "",
  currencySymbol: "₱",
  defaultTaxPercent: 12,
  defaultLowStock: 10,
  receiptFooter: "Thank you for ordering at Isay Fried Chicken!",
};

export const PAGE_LIMITS = {
  customers: 100,
  suppliers: 10,
  sales: 50,
  deliveries: 50,
  orders: 200,
  auditLogs: 150,
  payments: 50,
  products: 10,
  users: 10,
  expenses: 50,
} as const;
