"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  ChefHat,
  ChevronDown,
  ClipboardList,
  DollarSign,
  Drumstick,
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

import { cn } from "@/lib/utils";

type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
};

type NavGroup = NavLink & {
  children: NavLink[];
};

type NavItem = NavLink | NavGroup;

type NavSection = {
  label: string;
  items: NavItem[];
};

function isGroup(item: NavItem): item is NavGroup {
  return Array.isArray((item as NavGroup).children);
}

const navSections: NavSection[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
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
      },
      {
        href: "/suppliers",
        label: "Supplier",
        icon: UserCheck,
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
      },
      {
        href: "#productsGroup",
        label: "Products",
        icon: Package,
        children: [
          {
            href: "/products",
            label: "Grocery Products",
            icon: Package,
          },
          {
            href: "/products/bodega",
            label: "Bodega Products",
            icon: ShoppingBasket,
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
      },
      {
        href: "/deliveries",
        label: "Deliveries",
        icon: Truck,
      },
      {
        href: "#slicingGroup",
        label: "Slicing",
        icon: Scissors,
        children: [
          {
            href: "/slicing/history",
            label: "Slice History",
            icon: History,
          },
          {
            href: "/slicing/daily-summary",
            label: "Slice Daily Summary",
            icon: History,
          },
          {
            href: "/slicing/standard-packs",
            label: "Standard PCS & Packs",
            icon: PackageOpen,
          },
        ],
      },
      {
        href: "#productionGroup",
        label: "Production",
        icon: Factory,
        children: [
          {
            href: "/recipes",
            label: "Recipes",
            icon: ChefHat,
          },
          {
            href: "/production",
            label: "Production Runs",
            icon: Factory,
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
        children: [
          {
            href: "/sales",
            label: "Sales",
            icon: Receipt,
          },
          {
            href: "/sales/grocery",
            label: "Sale Grocery",
            icon: ShoppingBasket,
          },
          {
            href: "/sales/history",
            label: "Sales History",
            icon: History,
          },
          {
            href: "/sales/per-item",
            label: "Sale Per Item",
            icon: ListChecks,
          },
        ],
      },
      {
        href: "#paymentsGroup",
        label: "Payments",
        icon: Wallet,
        children: [
          {
            href: "/payments",
            label: "Payment History",
            icon: ClipboardList,
          },
          {
            href: "/payments/new",
            label: "Add Payment",
            icon: PlusCircle,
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
        children: [
          {
            href: "/inventory",
            label: "Whole Chicken Movement",
            icon: ArrowLeftRight,
          },
          {
            href: "/inventory/bodega",
            label: "Bodega Stock Movement",
            icon: ArrowLeftRight,
          },
        ],
      },
      {
        href: "/expenses",
        label: "Expenses Bodega",
        icon: Banknote,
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
        children: [
          {
            href: "/profit/statement",
            label: "Statement of Comp. Income",
            icon: FileText,
          },
          {
            href: "/profit/price-analyst",
            label: "Price Analyst",
            icon: LineChart,
          },
          {
            href: "/profit/bodega",
            label: "Bodega Profit",
            icon: Building2,
          },
          {
            href: "/profit/products",
            label: "Products Profit",
            icon: PackageOpen,
          },
        ],
      },
      {
        href: "/reports",
        label: "Reports",
        icon: ClipboardList,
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
      },
      {
        href: "/audit",
        label: "Audit Log",
        icon: ShieldCheck,
      },
      {
        href: "/employees",
        label: "Users",
        icon: Users,
      },
    ],
  },
];

const navItems: NavItem[] = navSections.flatMap((s) => s.items);

const allNavLinks: NavLink[] = navItems.flatMap((item) =>
  isGroup(item) ? item.children : [item],
);

function matchesHref(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function findActiveHref(pathname: string): string | null {
  let best: string | null = null;
  for (const link of allNavLinks) {
    if (!matchesHref(pathname, link.href)) continue;
    if (!best || link.href.length > best.length) best = link.href;
  }
  return best;
}

function findActiveGroupKey(pathname: string): string | null {
  const activeHref = findActiveHref(pathname);
  if (!activeHref) return null;
  for (const item of navItems) {
    if (!isGroup(item)) continue;
    if (item.children.some((child) => child.href === activeHref)) {
      return item.href;
    }
  }
  return null;
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const activeHref = findActiveHref(pathname);
  const [openGroup, setOpenGroup] = useState<string | null>(() =>
    findActiveGroupKey(pathname),
  );
  // Adjust state during render when pathname changes, instead of in an effect.
  // See https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [lastSyncedPath, setLastSyncedPath] = useState(pathname);
  if (pathname !== lastSyncedPath) {
    setLastSyncedPath(pathname);
    const next = findActiveGroupKey(pathname);
    if (next) setOpenGroup(next);
  }

  function handleToggle(key: string) {
    setOpenGroup((prev) => (prev === key ? null : key));
  }

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-sidebar-emerald text-white">
      {/* Decorative mesh + grid wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-sidebar-mesh opacity-90"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-grid-soft bg-grid-24 opacity-[0.08]"
      />

      {/* Brand block */}
      <div className="relative flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <span className="brand-gradient-vivid flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-emerald-glow ring-1 ring-white/20">
          <Drumstick className="h-5 w-5" />
        </span>
        <div className="leading-tight">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-200/80">
            POS System
          </p>
          <p className="font-display text-[15px] font-extrabold text-white">
            Dashboard
          </p>
        </div>
      </div>

      {/* Nav scroll area */}
      <nav className="scrollbar-thin relative flex-1 overflow-y-auto px-3 py-4">
        {navSections.map((section, sIdx) => (
          <div key={section.label} className={cn(sIdx > 0 && "mt-5")}>
            <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-200/50">
              {section.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;

                if (!isGroup(item)) {
                  const active = activeHref === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        className={cn("nav-item", active && "nav-item-active")}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {active && (
                          <span className="ml-auto h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(52,211,153,0.25)]" />
                        )}
                      </Link>
                    </li>
                  );
                }

                const expanded = openGroup === item.href;
                const groupActive = item.children.some(
                  (child) => child.href === activeHref,
                );

                return (
                  <li key={item.href}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => handleToggle(item.href)}
                      className={cn(
                        "nav-item w-full text-left",
                        groupActive && "nav-item-active",
                      )}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 transition-transform duration-200",
                          expanded ? "rotate-180" : "rotate-0",
                        )}
                      />
                    </button>
                    {expanded && (
                      <ul className="relative ms-3 mt-1 list-none space-y-0.5 border-l border-white/10 ps-3">
                        {item.children.map((child) => {
                          const ChildIcon = child.icon;
                          const childActive = activeHref === child.href;
                          return (
                            <li key={child.href}>
                              <Link
                                href={child.href}
                                onClick={onNavigate}
                                className={cn(
                                  "nav-subitem",
                                  childActive && "nav-subitem-active",
                                )}
                              >
                                <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">
                                  {child.label}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
