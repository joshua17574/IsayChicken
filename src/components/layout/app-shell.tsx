"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { BranchOption } from "@/components/layout/branch-switcher";
import type { Role } from "@/lib/constants";

const MobileSidebarSheet = dynamic(
  () =>
    import("@/components/layout/mobile-sidebar-sheet").then(
      (mod) => mod.MobileSidebarSheet,
    ),
  { ssr: false },
);

export function AppShell({
  user,
  notificationsPromise,
  branchesPromise,
  activeBranchId,
  children,
}: {
  user: { id: string; name: string; username: string; role: Role };
  notificationsPromise: Promise<{
    lowStock: { id: string; name: string; stock: number }[];
    pendingOrders: number;
  }>;
  branchesPromise: Promise<BranchOption[]>;
  activeBranchId: string;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <Topbar
        user={user}
        notificationsPromise={notificationsPromise}
        branchesPromise={branchesPromise}
        activeBranchId={activeBranchId}
        onOpenMobileNav={() => setMobileOpen(true)}
      />

      <div className="flex w-full flex-1">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 bg-sidebar-emerald lg:block">
          <div className="sticky top-16 h-[calc(100vh-4rem)]">
            <Sidebar userRole={user.role} />
          </div>
        </aside>

        {/* Mobile sidebar (sheet) */}
        {mobileOpen && (
          <MobileSidebarSheet
            open={mobileOpen}
            onOpenChange={setMobileOpen}
            userRole={user.role}
          />
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>

      <footer className="border-t border-emerald-100/70 bg-white/70 px-6 py-4 text-center backdrop-blur">
        <p className="text-xs font-medium text-slate-500">
          © {new Date().getFullYear()} POS System
        </p>
      </footer>
    </div>
  );
}
