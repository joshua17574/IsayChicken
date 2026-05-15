"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Clock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  ShoppingCart,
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

  // Show the user's role under their name in the trigger when it adds info
  // beyond what's already in the avatar/name. If the user's name equals the
  // role label (e.g. seed account "Admin" with role admin), show the email
  // instead so the dropdown trigger never reads "Admin / Admin".
  const roleLabel = ROLE_LABELS[user.role];
  const triggerSubLabel =
    user.name && user.name.toLowerCase() === roleLabel.toLowerCase()
      ? user.email
      : roleLabel;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/85 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-white/70 sm:gap-3 sm:px-4 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <Sidebar role={user.role} onNavigate={() => setSheetOpen(false)} />
          </SheetContent>
        </Sheet>
        <Button
          variant="ghost"
          size="icon"
          className="hidden md:inline-flex"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </Button>
        <div className="min-w-0 flex-1">
          <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
            <span className="font-medium uppercase tracking-wider text-brand-700/80">
              Isay
            </span>
            <span className="text-slate-300">/</span>
            <span className="truncate">{title}</span>
            {section && (
              <>
                <span className="text-slate-300">/</span>
                <span className="truncate text-muted-foreground/80">
                  {section}
                </span>
              </>
            )}
          </div>
          <p className="truncate text-base font-bold text-slate-900 sm:text-lg">
            {title}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs text-slate-600 lg:flex">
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
              className="relative h-10 w-10 rounded-full border-slate-200"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
              {totalNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow ring-2 ring-white">
                  {totalNotifications > 9 ? "9+" : totalNotifications}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Notifications</span>
              {totalNotifications > 0 && (
                <Badge variant="muted">{totalNotifications}</Badge>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.pendingOrders > 0 && (
              <DropdownMenuItem asChild>
                <Link
                  href="/kitchen"
                  className="flex items-start gap-3 py-2.5"
                >
                  <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                    <ShoppingCart className="h-4 w-4" />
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
                  <DropdownMenuItem key={p.id} asChild>
                    <Link
                      href="/inventory"
                      className="flex items-start gap-3 py-2.5"
                    >
                      <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-rose-700">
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
                  <DropdownMenuItem asChild>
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
              <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                You&rsquo;re all caught up.
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <Badge
          variant="outline"
          className={cn(
            "hidden h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold xl:inline-flex",
            ROLE_TONE[user.role],
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {roleLabel}
        </Badge>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Open user menu"
              className="group flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 pr-2 pl-1 py-1 text-sm shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 sm:gap-2.5 sm:pr-2.5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white shadow-sm shadow-brand-600/20 ring-2 ring-white">
                {initials}
              </span>
              <span className="hidden min-w-0 text-left sm:block">
                <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight text-slate-900">
                  {user.name}
                </span>
                <span className="block max-w-[140px] truncate text-[11px] leading-tight text-muted-foreground">
                  {triggerSubLabel}
                </span>
              </span>
              <ChevronDown
                aria-hidden
                className="hidden h-4 w-4 shrink-0 text-slate-400 transition-transform group-data-[state=open]:rotate-180 sm:block"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              <div className="font-semibold leading-tight">{user.name}</div>
              <div className="mt-0.5 truncate text-xs font-normal text-muted-foreground">
                {user.email}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <Badge
                variant="outline"
                className={cn(
                  "w-full justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold",
                  ROLE_TONE[user.role],
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {roleLabel}
              </Badge>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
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
