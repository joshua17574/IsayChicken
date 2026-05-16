"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { LogOut, Menu, UserCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/constants";

export function Topbar({
  onOpenMobileNav,
}: {
  user: { id: string; name: string; email: string; role: Role };
  notifications: {
    lowStock: { id: string; name: string; stock: number }[];
    pendingOrders: number;
  };
  onOpenMobileNav?: () => void;
}) {
  return (
    <nav className="sticky top-0 z-30 flex h-16 w-full items-center border-b border-slate-200 bg-white px-4 shadow-sm">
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
            className="flex items-center gap-2"
            aria-label="ISAY Fried Chicken dashboard"
          >
            <span
              className="flex h-10 w-10 items-center justify-center rounded-lg text-white shadow"
              style={{
                background: "linear-gradient(135deg, #FF0000, #FFD700)",
              }}
            >
              <span className="font-display text-base font-extrabold">IF</span>
            </span>
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                ISAY Fried Chicken
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-red-600">
                Dashboard
              </span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/profile/edit"
            className="flex items-center gap-2"
            title="Edit Profile"
          >
            <UserCircle2 className="h-9 w-9 text-blue-600" />
            <span className="hidden font-bold text-slate-900 sm:inline">
              Profile
            </span>
          </Link>

          <Button
            variant="destructive"
            className="ms-3 inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </div>
    </nav>
  );
}
