"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Drumstick,
  LogOut,
  Menu,
  PackageOpen,
  Receipt,
  Settings,
  UserCircle2,
} from "lucide-react";
import { Suspense, use, useEffect, useRef, useState } from "react";

import { BranchSwitcher, type BranchOption } from "@/components/layout/branch-switcher";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

type LowStockItem = { id: string; name: string; stock: number };
type NotificationsData = {
  lowStock: LowStockItem[];
  pendingOrders: number;
};

export function Topbar({
  user,
  notificationsPromise,
  branchesPromise,
  activeBranchId,
  onOpenMobileNav,
}: {
  user: { id: string; name: string; username: string; role: Role };
  notificationsPromise: Promise<NotificationsData>;
  branchesPromise: Promise<BranchOption[]>;
  activeBranchId: string;
  onOpenMobileNav?: () => void;
}) {
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (bellRef.current && !bellRef.current.contains(target)) setBellOpen(false);
      if (profileRef.current && !profileRef.current.contains(target))
        setProfileOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initials =
    user.name
      ?.split(" ")
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || user.username[0]?.toUpperCase() || "U";

  const onToggleBell = () => {
    setBellOpen((s) => !s);
    setProfileOpen(false);
  };
  const onCloseBell = () => setBellOpen(false);

  return (
    <nav className="sticky top-0 z-30 flex h-16 w-full items-center border-b border-emerald-100/70 bg-white/85 px-4 backdrop-blur-md shadow-[0_1px_0_rgba(16,185,129,0.06),0_8px_24px_-16px_rgba(15,23,42,0.08)]">
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-3">
          {onOpenMobileNav && (
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={onOpenMobileNav}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
          )}

          <Link
            href="/dashboard"
            className="group flex items-center gap-3"
            aria-label="POS Dashboard"
          >
            <span className="brand-gradient-vivid flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-emerald-glow ring-1 ring-white/40 transition-transform duration-200 group-hover:rotate-[-3deg]">
              <Drumstick className="h-5 w-5" />
            </span>
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-[14px] font-extrabold tracking-tight text-slate-900">
                POS System
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-700">
                Dashboard
              </span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Suspense fallback={null}>
            <BranchSwitcherAsync
              promise={branchesPromise}
              activeBranchId={activeBranchId}
            />
          </Suspense>

          {/* Notifications */}
          <div ref={bellRef} className="relative">
            <Suspense
              fallback={
                <NotificationsBellButton
                  open={bellOpen}
                  count={0}
                  showPing={false}
                  onClick={onToggleBell}
                />
              }
            >
              <NotificationsBell
                promise={notificationsPromise}
                open={bellOpen}
                onToggleOpen={onToggleBell}
                onClose={onCloseBell}
              />
            </Suspense>
          </div>

          {/* Profile menu */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((s) => !s);
                setBellOpen(false);
              }}
              aria-label="Account menu"
              className={cn(
                "flex items-center gap-2 rounded-xl border border-transparent px-1.5 py-1 transition-all hover:border-emerald-200 hover:bg-emerald-50",
                profileOpen && "border-emerald-200 bg-emerald-50",
              )}
            >
              <span className="brand-gradient-vivid flex h-9 w-9 items-center justify-center rounded-full font-display text-sm font-extrabold text-white shadow-emerald-glow ring-1 ring-white/40">
                {initials}
              </span>
              <span className="hidden flex-col text-left leading-tight sm:flex">
                <span className="text-sm font-bold text-slate-900">
                  {user.name || "Account"}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                  {ROLE_LABELS[user.role] ?? user.role}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "hidden h-4 w-4 text-slate-400 transition-transform sm:block",
                  profileOpen && "rotate-180",
                )}
              />
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-12 z-40 w-64 origin-top-right animate-fade-in rounded-2xl border border-slate-200 bg-white p-2 shadow-soft-lg ring-1 ring-emerald-100">
                <div className="flex items-center gap-3 rounded-xl bg-emerald-50/70 p-3">
                  <span className="brand-gradient-vivid flex h-10 w-10 items-center justify-center rounded-full font-display text-sm font-extrabold text-white shadow-emerald-glow ring-1 ring-white/40">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {user.name || "Account"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{user.username}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-col">
                  <Link
                    href="/profile/edit"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-brand-700"
                  >
                    <UserCircle2 className="h-4 w-4" />
                    Edit profile
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-brand-700"
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </Link>
                  <div className="my-1 h-px bg-slate-100" />
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

function NotificationsBellButton({
  open,
  count,
  showPing,
  onClick,
}: {
  open: boolean;
  count: number;
  showPing: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Notifications"
      className={cn(
        "relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 transition-all hover:bg-emerald-50 hover:text-brand-700",
        open && "bg-emerald-50 text-brand-700",
      )}
    >
      <Bell className="h-5 w-5" />
      {count > 0 && (
        <>
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white shadow ring-2 ring-white">
            {count}
          </span>
          {showPing && (
            <span className="absolute right-1.5 top-1.5 h-4 w-4 animate-pulse-ring rounded-full" />
          )}
        </>
      )}
    </button>
  );
}

function NotificationsBell({
  promise,
  open,
  onToggleOpen,
  onClose,
}: {
  promise: Promise<NotificationsData>;
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
}) {
  const notifications = use(promise);
  const totalCount =
    notifications.lowStock.length + (notifications.pendingOrders > 0 ? 1 : 0);
  return (
    <>
      <NotificationsBellButton
        open={open}
        count={totalCount}
        showPing={totalCount > 0}
        onClick={onToggleOpen}
      />
      {open && (
        <div className="absolute right-0 top-12 z-40 w-80 origin-top-right animate-fade-in rounded-2xl border border-slate-200 bg-white shadow-soft-lg ring-1 ring-emerald-100">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-bold text-slate-900">Notifications</p>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">
              {totalCount} new
            </span>
          </div>
          <div className="max-h-80 overflow-y-auto scrollbar-thin">
            {notifications.pendingOrders > 0 && (
              <Link
                href="/orders"
                onClick={onClose}
                className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-emerald-50/60"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-brand-700">
                  <Receipt className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {notifications.pendingOrders} pending order
                    {notifications.pendingOrders === 1 ? "" : "s"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Open the orders board to fire to kitchen
                  </p>
                </div>
              </Link>
            )}
            {notifications.lowStock.length > 0 ? (
              notifications.lowStock.map((item) => (
                <Link
                  key={item.id}
                  href="/inventory"
                  onClick={onClose}
                  className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0 transition-colors hover:bg-emerald-50/60"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <PackageOpen className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Only {item.stock} left in stock
                    </p>
                  </div>
                </Link>
              ))
            ) : notifications.pendingOrders === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-brand-700">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-slate-900">
                  All caught up
                </p>
                <p className="text-xs text-muted-foreground">
                  No pending orders or low-stock items right now.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

function BranchSwitcherAsync({
  promise,
  activeBranchId,
}: {
  promise: Promise<BranchOption[]>;
  activeBranchId: string;
}) {
  const branches = use(promise);
  return <BranchSwitcher branches={branches} activeBranchId={activeBranchId} />;
}
