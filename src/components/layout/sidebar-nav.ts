import {
  ArrowLeftRight,
  Banknote,
  Building2,
  ChefHat,
  ClipboardList,
  DollarSign,
  Factory,
  FileText,
  History,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Package,
  PackageOpen,
  PlusCircle,
  Receipt,
  Scissors,
  Settings,
  ShoppingBag,
  ShoppingBasket,
  ShieldCheck,
  ShoppingCart,
  Tags,
  Truck,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { Role } from "@/lib/constants";

export type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
};

export type NavGroup = NavLink & {
  children: NavLink[];
};

export type NavItem = NavLink | NavGroup;

export type NavSection = {
  label: string;
  items: NavItem[];
};

export function isGroup(item: NavItem): item is NavGroup {
  return Array.isArray((item as NavGroup).children);
}

// Role lists below mirror the server-side `canAccess` checks on each route.
// Admins always pass `canSee` regardless of this list (see `canSee`).
export const navSections: NavSection[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "manager", "cashier"],
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        href: "/customers",
        label: "Customer",
        icon: Users,
        roles: ["admin", "manager", "cashier"],
      },
      {
        href: "/suppliers",
        label: "Supplier",
        icon: UserCheck,
        roles: ["admin", "manager", "cashier"],
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        href: "/categories",
        label: "Category",
        icon: Tags,
        roles: ["admin", "manager"],
      },
      {
        href: "#productsGroup",
        label: "Products",
        icon: Package,
        roles: ["admin", "manager"],
        children: [
          {
            href: "/products",
            label: "Grocery Products",
            icon: Package,
            roles: ["admin", "manager"],
          },
          {
            href: "/products/bodega",
            label: "Bodega Products",
            icon: ShoppingBasket,
            roles: ["admin", "manager"],
          },
        ],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        href: "/purchases",
        label: "Purchase Item",
        icon: ShoppingBag,
        roles: ["admin", "manager", "cashier"],
      },
      {
        href: "/deliveries",
        label: "Deliveries",
        icon: Truck,
        roles: ["admin", "manager", "cashier"],
      },
      {
        href: "#slicingGroup",
        label: "Slicing",
        icon: Scissors,
        roles: ["admin", "manager", "cashier"],
        children: [
          {
            href: "/slicing/history",
            label: "Slice History",
            icon: History,
            roles: ["admin", "manager", "cashier"],
          },
          {
            href: "/slicing/daily-summary",
            label: "Slice Daily Summary",
            icon: History,
            roles: ["admin", "manager", "cashier"],
          },
          {
            href: "/slicing/standard-packs",
            label: "Standard PCS & Packs",
            icon: PackageOpen,
            roles: ["admin", "manager", "cashier"],
          },
        ],
      },
      {
        href: "#productionGroup",
        label: "Production",
        icon: Factory,
        roles: ["admin", "manager", "kitchen"],
        children: [
          {
            href: "/recipes",
            label: "Recipes",
            icon: ChefHat,
            roles: ["admin", "manager", "kitchen"],
          },
          {
            href: "/production",
            label: "Production Runs",
            icon: Factory,
            roles: ["admin", "manager", "kitchen"],
          },
        ],
      },
    ],
  },
  {
    label: "Revenue",
    items: [
      {
        href: "#salesGroup",
        label: "Sales",
        icon: ShoppingCart,
        roles: ["admin", "manager", "cashier"],
        children: [
          {
            href: "/sales",
            label: "Sales",
            icon: Receipt,
            roles: ["admin", "manager", "cashier"],
          },
          {
            href: "/sales/grocery",
            label: "Sale Grocery",
            icon: ShoppingBasket,
            roles: ["admin", "manager", "cashier"],
          },
          {
            href: "/sales/history",
            label: "Sales History",
            icon: History,
            roles: ["admin", "manager", "cashier"],
          },
          {
            href: "/sales/per-item",
            label: "Sale Per Item",
            icon: ListChecks,
            roles: ["admin", "manager", "cashier"],
          },
        ],
      },
      {
        href: "#paymentsGroup",
        label: "Payments",
        icon: Wallet,
        roles: ["admin", "manager", "cashier"],
        children: [
          {
            href: "/payments",
            label: "Payment History",
            icon: ClipboardList,
            roles: ["admin", "manager", "cashier"],
          },
          {
            href: "/payments/new",
            label: "Add Payment",
            icon: PlusCircle,
            roles: ["admin", "manager", "cashier"],
          },
        ],
      },
    ],
  },
  {
    label: "Stock",
    items: [
      {
        href: "#inventoryGroup",
        label: "Inventory",
        icon: PackageOpen,
        roles: ["admin", "manager"],
        children: [
          {
            href: "/inventory",
            label: "Whole Chicken Movement",
            icon: ArrowLeftRight,
            roles: ["admin", "manager"],
          },
          {
            href: "/inventory/bodega",
            label: "Bodega Stock Movement",
            icon: ArrowLeftRight,
            roles: ["admin", "manager"],
          },
        ],
      },
      {
        href: "/expenses",
        label: "Expenses Bodega",
        icon: Banknote,
        roles: ["admin", "manager", "cashier"],
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        href: "#profitGroup",
        label: "Profit",
        icon: DollarSign,
        roles: ["admin", "manager"],
        children: [
          {
            href: "/profit/statement",
            label: "Statement of Comp. Income",
            icon: FileText,
            roles: ["admin", "manager"],
          },
          {
            href: "/profit/price-analyst",
            label: "Price Analyst",
            icon: LineChart,
            roles: ["admin", "manager"],
          },
          {
            href: "/profit/bodega",
            label: "Bodega Profit",
            icon: Building2,
            roles: ["admin", "manager"],
          },
          {
            href: "/profit/products",
            label: "Products Profit",
            icon: PackageOpen,
            roles: ["admin", "manager"],
          },
        ],
      },
      {
        href: "/reports",
        label: "Reports",
        icon: ClipboardList,
        roles: ["admin", "manager"],
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        href: "/settings",
        label: "Settings",
        icon: Settings,
        roles: ["admin"],
      },
      {
        href: "/audit",
        label: "Audit Log",
        icon: ShieldCheck,
        roles: ["admin"],
      },
      {
        href: "/employees",
        label: "Users",
        icon: Users,
        roles: ["admin"],
      },
    ],
  },
];

/**
 * Returns true if the given role is allowed to see the nav item.
 * Mirrors the auth `canAccess` semantics: admins always pass, items
 * without a `roles` list are visible to anyone signed in.
 */
export function canSee(
  role: Role | undefined | null,
  item: { roles?: Role[] },
): boolean {
  if (!role) return false;
  if (role === "admin") return true;
  if (!item.roles) return true;
  return item.roles.includes(role);
}

/**
 * Filter nav sections for the given role. Groups with no visible children
 * are dropped, and sections with no visible items are dropped too.
 */
export function getVisibleSections(
  role: Role | undefined | null,
  sections: NavSection[] = navSections,
): NavSection[] {
  return sections
    .map((section) => {
      const items: NavItem[] = section.items.flatMap((item) => {
        if (!canSee(role, item)) return [];
        if (!isGroup(item)) return [item];
        const visibleChildren = item.children.filter((child) =>
          canSee(role, child),
        );
        if (visibleChildren.length === 0) return [];
        return [{ ...item, children: visibleChildren }];
      });
      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);
}
