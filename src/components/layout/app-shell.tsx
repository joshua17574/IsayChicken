"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { BranchOption } from "@/components/layout/branch-switcher";
import type { Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

const MobileSidebarSheet = dynamic(
  () =>
    import("@/components/layout/mobile-sidebar-sheet").then(
      (mod) => mod.MobileSidebarSheet,
    ),
  { ssr: false },
);

const SIDEBAR_COLLAPSED_KEY = "isay-sidebar-collapsed";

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
  const [collapsed, setCollapsed] = useState(false);
  // Hydrate the persisted collapsed state once, during render rather than in
  // an effect, so the very first paint after hydration reflects the user's
  // preference. The sentinel guarantees this runs exactly once.
  // See https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [hydratedFromStorage, setHydratedFromStorage] = useState(false);
  if (!hydratedFromStorage && typeof window !== "undefined") {
    setHydratedFromStorage(true);
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore — sidebar will just default to expanded
    }
  }

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore — collapse still updates in-memory
      }
      return next;
    });
  }

  return (
    <div className="app-canvas relative min-h-screen text-foreground">
      {/* Desktop sidebar — fixed full-height on the left */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden h-screen shrink-0 transition-[width] duration-300 lg:block",
          collapsed ? "w-[84px]" : "w-[260px]",
        )}
      >
        <Sidebar
          userRole={user.role}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
        />
      </aside>

      {/* Mobile sidebar (sheet) — always shows the full-width version */}
      {mobileOpen && (
        <MobileSidebarSheet
          open={mobileOpen}
          onOpenChange={setMobileOpen}
          userRole={user.role}
        />
      )}

      {/* Main column — offset by sidebar width on lg+ */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-300",
          collapsed ? "lg:pl-[84px]" : "lg:pl-[260px]",
        )}
      >
        <Topbar
          user={user}
          notificationsPromise={notificationsPromise}
          branchesPromise={branchesPromise}
          activeBranchId={activeBranchId}
          onOpenMobileNav={() => setMobileOpen(true)}
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
