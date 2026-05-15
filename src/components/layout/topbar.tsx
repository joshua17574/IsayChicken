"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  ChefHat,
  Clock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sidebar } from "@/components/layout/sidebar";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ROLE_TONE: Record<Role, string> = {
  admin: "border-amber-200 bg-amber-50 text-amber-800",
  manager: "border-sky-200 bg-sky-50 text-sky-800",
  cashier: "border-brand-200 bg-brand-50 text-brand-800",
  kitchen: "border-orange-200 bg-orange-50 text-orange-800",
};

const ROLE_AVATAR_BG: Record<Role, string> = {
  admin: "from-amber-500 to-orange-500",
  manager: "from-sky-500 to-blue-600",
  cashier: "from-brand-500 to-brand-600",
  kitchen: "from-orange-500 to-rose-500",
};

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/pos": "Point of Sale",
  "/orders": "Orders",
  "/kitchen": "Kitchen Display",
  "/products": "Products",
  "/inventory": "Inventory",
  "/customers": "Customers",
  "/reports": "Reports",
  "/employees": "Employees",
  "/settings": "Settings",
};

function deriveTitle(pathname: string): { title: string; section?: string } {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return { title: "Dashboard" };
  const root = `/${segments[0]}`;
  const base = PAGE_TITLES[root] ?? segments[0];
  if (segments.length > 1) {
    return { title: base, section: segments.slice(1).join(" / ") };
  }
  return { title: base };
}

export function Topbar({
  user,
  notifications,
  collapsed,
  onToggleCollapsed,
}: {
  user: { id: string; name: string; email: string; role: Role };
  notifications: {
    lowStock: { id: string; name: string; stock: number }[];
    pendingOrders: number;
  };
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30 * 1000);
    return () => clearInterval(id);
  }, []);

  const { title, section } = deriveTitle(pathname);
  const initials = (user.name || user.email || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const totalNotifications =
    notifications.lowStock.length + notifications.pendingOrders;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/75 px-4 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-xl md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden">
              <Menu className="h-5 w-5" />
              <span className="sr-only">Open navigation</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <Sidebar role={user.role} onNavigate={() => setSheetOpen(false)} />
          </SheetContent>
        </Sheet>
        <Button
          variant="ghost"
          size="icon"
          className="hidden h-9 w-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 md:inline-flex"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </Button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="hidden sm:inline">Isay Fried Chicken</span>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <span className="truncate font-medium text-slate-700">
              {title}
            </span>
            {section && (
              <>
                <span className="hidden text-slate-300 sm:inline">/</span>
                <span className="hidden truncate text-muted-foreground sm:inline">
                  {section}
                </span>
              </>
            )}
          </div>
          <p className="truncate font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            {title}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          asChild
          size="sm"
          variant="success"
          className="hidden h-9 gap-1.5 rounded-full px-3.5 shadow-brand-glow sm:inline-flex"
        >
          <Link href="/pos">
            <Sparkles className="h-3.5 w-3.5" /> New order
          </Link>
        </Button>

        <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-xs text-slate-600 shadow-sm xl:flex">
          <Clock className="h-3.5 w-3.5 text-brand-600" />
          <span suppressHydrationWarning>
            {now
              ? now.toLocaleString("en-PH", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : ""}
          </span>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="relative h-10 w-10 rounded-full border-slate-200 bg-white shadow-sm hover:border-brand-200 hover:bg-brand-50/60"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
              {totalNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow ring-2 ring-white">
                  {totalNotifications > 9 ? "9+" : totalNotifications}
                </span>
              )}
              {totalNotifications > 0 && (
                <span
                  aria-hidden
                  className="absolute right-0 top-0 h-3 w-3 animate-ping rounded-full bg-rose-400 opacity-75"
                />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 rounded-2xl p-2">
            <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5">
              <span className="text-sm font-semibold text-slate-900">
                Notifications
              </span>
              {totalNotifications > 0 ? (
                <Badge variant="muted" className="rounded-full">
                  {totalNotifications} new
                </Badge>
              ) : (
                <span className="text-[11px] text-muted-foreground">
                  All clear
                </span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.pendingOrders > 0 && (
              <DropdownMenuItem asChild className="rounded-xl p-0">
                <Link
                  href="/kitchen"
                  className="flex items-start gap-3 p-2.5"
                >
                  <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 ring-1 ring-amber-200">
                    <ChefHat className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-sm">
                    <span className="block font-semibold text-slate-900">
                      {notifications.pendingOrders} order
                      {notifications.pendingOrders === 1 ? "" : "s"} in queue
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Pending or preparing — open kitchen
                    </span>
                  </span>
                </Link>
              </DropdownMenuItem>
            )}
            {notifications.lowStock.length > 0 && (
              <>
                {notifications.lowStock.slice(0, 5).map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    asChild
                    className="rounded-xl p-0"
                  >
                    <Link
                      href="/inventory"
                      className="flex items-start gap-3 p-2.5"
                    >
                      <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700 ring-1 ring-rose-200">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <span className="flex-1 text-sm">
                        <span className="block font-semibold text-slate-900">
                          Low stock: {p.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Only {p.stock} left
                        </span>
                      </span>
                    </Link>
                  </DropdownMenuItem>
                ))}
                {notifications.lowStock.length > 5 && (
                  <DropdownMenuItem asChild className="rounded-xl">
                    <Link
                      href="/inventory"
                      className="justify-center text-sm font-medium text-brand-700"
                    >
                      View all low-stock items
                    </Link>
                  </DropdownMenuItem>
                )}
              </>
            )}
            {totalNotifications === 0 && (
              <div className="flex flex-col items-center gap-2 px-3 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900">
                    You&rsquo;re all caught up
                  </p>
                  <p className="text-xs text-muted-foreground">
                    No alerts right now. Nice work!
                  </p>
                </div>
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <Badge
          variant="outline"
          className={cn(
            "hidden h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-sm sm:inline-flex",
            ROLE_TONE[user.role],
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {ROLE_LABELS[user.role]}
        </Badge>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-sm shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50/60 hover:shadow"
            >
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white shadow-inner",
                  ROLE_AVATAR_BG[user.role],
                )}
              >
                {initials}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight text-slate-900">
                  {user.name}
                </span>
                <span className="block max-w-[140px] truncate text-[11px] text-muted-foreground">
                  {ROLE_LABELS[user.role]}
                </span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 rounded-2xl p-2">
            <DropdownMenuLabel className="rounded-xl bg-gradient-to-br from-brand-50 to-amber-50 p-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold text-white shadow",
                    ROLE_AVATAR_BG[user.role],
                  )}
                >
                  {initials}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {user.name}
                  </div>
                  <div className="truncate text-[11px] font-normal text-muted-foreground">
                    {user.email}
                  </div>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled className="rounded-xl opacity-100">
              <ShieldCheck className="mr-2 h-4 w-4 text-brand-600" />
              Role · {ROLE_LABELS[user.role]}
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="rounded-xl">
              <Link href="/pos">
                <ShoppingCart className="mr-2 h-4 w-4" />
                Open POS
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="rounded-xl text-destructive focus:text-destructive"
              onSelect={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
