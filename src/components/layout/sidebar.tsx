"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  ChevronDown,
  ClipboardList,
  Clock,
  DollarSign,
  History,
  LayoutDashboard,
  ListChecks,
  Package,
  PackageOpen,
  PlusCircle,
  Receipt,
  Scissors,
  ShoppingBag,
  ShoppingBasket,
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

function isGroup(item: NavItem): item is NavGroup {
  return Array.isArray((item as NavGroup).children);
}

const navItems: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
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
        label: "Whole Chicken",
        icon: Package,
      },
      {
        href: "/products/bodega",
        label: "Bodega Products",
        icon: ShoppingBasket,
      },
    ],
  },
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
  {
    href: "#profitGroup",
    label: "Profit",
    icon: DollarSign,
    children: [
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
    href: "/employees",
    label: "Users",
    icon: Users,
  },
];

function findActiveGroupKey(pathname: string): string | null {
  for (const item of navItems) {
    if (!isGroup(item)) continue;
    const match = item.children.some(
      (child) =>
        pathname === child.href || pathname.startsWith(`${child.href}/`),
    );
    if (match) return item.href;
  }
  return null;
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const initialOpen = findActiveGroupKey(pathname);
  const [openGroup, setOpenGroup] = useState<string | null>(initialOpen);

  useEffect(() => {
    const next = findActiveGroupKey(pathname);
    if (next) setOpenGroup(next);
  }, [pathname]);

  function handleToggle(key: string) {
    setOpenGroup((prev) => (prev === key ? null : key));
  }

  return (
    <aside
      className="relative flex h-full w-full flex-col overflow-y-auto p-3 text-white"
      style={{
        background: "linear-gradient(135deg, #FF0000, #FFD700)",
      }}
    >
      <ul className="flex flex-col gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;

          if (!isGroup(item)) {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-all",
                    active
                      ? "bg-white/30 font-bold text-white"
                      : "text-slate-900 hover:bg-white/40",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          }

          const expanded = openGroup === item.href;
          const groupActive = item.children.some(
            (child) =>
              pathname === child.href ||
              pathname.startsWith(`${child.href}/`),
          );

          return (
            <li key={item.href}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => handleToggle(item.href)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium transition-all",
                  groupActive
                    ? "bg-white/25 text-slate-900"
                    : "text-slate-900 hover:bg-white/40",
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="flex-1 truncate">{item.label}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform duration-200",
                    expanded ? "rotate-180" : "rotate-0",
                  )}
                />
              </button>
              {expanded && (
                <ul className="ms-3 mt-1 list-none space-y-1 ps-3">
                  {item.children.map((child) => {
                    const ChildIcon = child.icon;
                    const childActive =
                      pathname === child.href ||
                      pathname.startsWith(`${child.href}/`);
                    return (
                      <li key={child.href}>
                        <Link
                          href={child.href}
                          onClick={onNavigate}
                          className={cn(
                            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                            childActive
                              ? "bg-white/30 font-bold text-white"
                              : "text-slate-900 hover:bg-white/40",
                          )}
                        >
                          <ChildIcon className="h-4 w-4" />
                          <span className="truncate">{child.label}</span>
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

      <div className="mt-auto" aria-hidden>
        <span className="sr-only">
          <Clock className="hidden" />
          End of navigation
        </span>
      </div>
    </aside>
  );
}
