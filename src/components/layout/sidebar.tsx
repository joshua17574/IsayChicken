"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ChefHat,
  ClipboardList,
  Drumstick,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Users,
  UserCog,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { Role } from "@/lib/constants";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    title: "Main",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["admin", "manager", "cashier", "kitchen"],
      },
      {
        href: "/pos",
        label: "POS",
        icon: ShoppingCart,
        roles: ["admin", "manager", "cashier"],
      },
    ],
  },
  {
    title: "Operations",
    items: [
      {
        href: "/orders",
        label: "Orders",
        icon: ClipboardList,
        roles: ["admin", "manager", "cashier", "kitchen"],
      },
      {
        href: "/kitchen",
        label: "Kitchen",
        icon: ChefHat,
        roles: ["admin", "manager", "kitchen"],
      },
    ],
  },
  {
    title: "Management",
    items: [
      {
        href: "/products",
        label: "Products",
        icon: Package,
        roles: ["admin", "manager"],
      },
      {
        href: "/inventory",
        label: "Inventory",
        icon: Boxes,
        roles: ["admin", "manager"],
      },
      {
        href: "/customers",
        label: "Customers",
        icon: Users,
        roles: ["admin", "manager", "cashier"],
      },
      {
        href: "/reports",
        label: "Reports",
        icon: BarChart3,
        roles: ["admin", "manager"],
      },
    ],
  },
  {
    title: "System",
    items: [
      {
        href: "/employees",
        label: "Employees",
        icon: UserCog,
        roles: ["admin"],
      },
      {
        href: "/settings",
        label: "Settings",
        icon: Settings,
        roles: ["admin"],
      },
    ],
  },
];

export function Sidebar({
  role,
  onNavigate,
  collapsed = false,
}: {
  role: Role;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-slate-200/80 bg-white transition-[width] duration-200 ease-out",
        collapsed ? "w-[72px]" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center gap-3 border-b border-slate-200/80 px-4",
          collapsed && "justify-center px-0",
        )}
      >
        <div className="brand-gradient relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md shadow-brand-600/25 ring-1 ring-white/20">
          <Drumstick className="h-5 w-5" />
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-accentYellow ring-2 ring-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight text-slate-900">
              Isay Fried Chicken
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              POS · Dashboard
            </p>
          </div>
        )}
      </div>

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => {
          const items = group.items.filter(
            (item) => role === "admin" || item.roles.includes(role),
          );
          if (items.length === 0) return null;
          return (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
                  {group.title}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium outline-none transition-all duration-150",
                      "focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                      active
                        ? "bg-brand-600 text-white shadow-sm shadow-brand-600/30"
                        : "text-slate-700 hover:bg-brand-50 hover:text-brand-700 active:bg-brand-100",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active && !collapsed && (
                      <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-accentYellow shadow-[0_0_10px_rgba(250,204,21,0.55)]" />
                    )}
                    {active && collapsed && (
                      <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-accentYellow shadow-[0_0_10px_rgba(250,204,21,0.55)]" />
                    )}
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-colors",
                        active
                          ? "text-white"
                          : "text-slate-400 group-hover:text-brand-600",
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {collapsed && (
                      <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 lg:block">
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="m-3 rounded-xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-3 text-xs">
          <p className="font-semibold text-brand-800">Need a hand?</p>
          <p className="mt-0.5 text-muted-foreground">
            Press{" "}
            <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm">
              /
            </kbd>{" "}
            to focus search anywhere.
          </p>
        </div>
      )}
    </aside>
  );
}
