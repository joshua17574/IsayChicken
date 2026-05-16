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
    <div className="flex min-h-screen flex-col bg-white">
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
          <SheetContent side="left" className="w-72 border-0 p-0">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 p-4">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>

      <footer
        className="mt-3 py-3 text-center shadow"
        style={{ backgroundColor: "#f8f9fa", color: "#6c757d" }}
      >
        <p className="mb-0">© 2025 ISAY Fried Chicken. All rights reserved.</p>
      </footer>
    </div>
  );
}
