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
  Sparkles,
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
  badge?: string;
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
        "relative flex h-full flex-col overflow-hidden border-r border-slate-200/80 bg-white/95 backdrop-blur-md transition-[width] duration-300",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      {/* Decorative wash */}
      <span
        aria-hidden
        className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-brand-100/40 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -right-20 bottom-0 h-56 w-56 rounded-full bg-amber-100/40 blur-3xl"
      />

      {/* Brand */}
      <Link
        href="/dashboard"
        className={cn(
          "relative z-10 flex h-16 items-center gap-3 border-b border-slate-200/80 px-4 transition-colors hover:bg-slate-50/60",
          collapsed && "justify-center px-0",
        )}
      >
        <div className="brand-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-brand-glow ring-1 ring-white/30">
          <Drumstick className="h-5 w-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight tracking-tight text-slate-900">
              Isay Fried Chicken
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-700">
              POS · Dashboard
            </p>
          </div>
        )}
      </Link>

      <nav className="scrollbar-thin relative z-10 flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => {
          const items = group.items.filter(
            (item) => role === "admin" || item.roles.includes(role),
          );
          if (items.length === 0) return null;
          return (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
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
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      active
                        ? "bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-brand-glow"
                        : "text-slate-700 hover:bg-brand-50 hover:text-brand-700",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active && !collapsed && (
                      <span
                        aria-hidden
                        className="absolute -left-3 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-amber-300 shadow-[0_0_12px_2px_rgba(252,211,77,0.55)]"
                      />
                    )}
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                        active
                          ? "bg-white/15 text-white ring-1 ring-white/25"
                          : "bg-slate-50 text-slate-500 ring-1 ring-slate-100 group-hover:bg-brand-100 group-hover:text-brand-700 group-hover:ring-brand-200",
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    {!collapsed && (
                      <>
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span
                            className={cn(
                              "ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold",
                              active
                                ? "bg-white/20 text-white"
                                : "bg-brand-100 text-brand-700",
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="relative z-10 m-3 overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-amber-50 p-3 shadow-soft">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-800">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            Pro tip
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
            Press{" "}
            <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm ring-1 ring-slate-200">
              /
            </kbd>{" "}
            to focus search anywhere in the app.
          </p>
        </div>
      )}
    </aside>
  );
}
