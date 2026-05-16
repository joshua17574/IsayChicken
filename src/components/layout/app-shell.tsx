"use client";

import { useState } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { Role } from "@/lib/constants";

export function AppShell({
  user,
  notifications,
  children,
}: {
  user: { id: string; name: string; email: string; role: Role };
  notifications: {
    lowStock: { id: string; name: string; stock: number }[];
    pendingOrders: number;
  };
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <Topbar
        user={user}
        notifications={notifications}
        onOpenMobileNav={() => setMobileOpen(true)}
      />

      <div className="flex w-full flex-1">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-16 h-[calc(100vh-4rem)]">
            <Sidebar />
          </div>
        </aside>

        {/* Mobile sidebar (sheet) */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-72 border-0 bg-transparent p-0">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>

      <footer className="mt-4 border-t border-emerald-100/70 bg-white/70 px-6 py-4 text-center backdrop-blur">
        <p className="text-xs font-medium text-slate-500">
          © {new Date().getFullYear()} ISAY Fried Chicken — Crafted with care.
        </p>
      </footer>
    </div>
  );
}
