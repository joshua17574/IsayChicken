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

const navItems: NavItem[] = [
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
];

export function Sidebar({
  role,
  onNavigate,
}: {
  role: Role;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = navItems.filter(
    (item) => role === "admin" || item.roles.includes(role),
  );

  return (
    <aside className="flex h-full w-64 flex-col border-r bg-card">
      <div className="flex h-16 items-center gap-2 border-b px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
          <Drumstick className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-tight text-brand-800">
            Isay Fried Chicken
          </p>
          <p className="text-xs text-muted-foreground">POS System</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-foreground hover:bg-brand-50 hover:text-brand-700",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4",
                  active ? "text-white" : "text-muted-foreground",
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-4 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">Isay Fried Chicken</p>
        <p>POS v1.0</p>
      </div>
    </aside>
  );
}
