"use client";

import { useEffect, useState } from "react";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { Role } from "@/lib/constants";

const STORAGE_KEY = "isay.sidebarCollapsed";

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
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "1") setCollapsed(true);
    } catch {
      // ignore (SSR / disabled storage)
    }
  }, []);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <div className="app-canvas relative flex min-h-screen">
      {/* Top-of-page brand color strip */}
      <span
        aria-hidden
        className="brand-gradient pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] animate-gradient-x"
        style={{ backgroundSize: "200% 200%" }}
      />
      <div className="sticky top-0 hidden h-screen md:block">
        <Sidebar role={user.role} collapsed={collapsed} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={user}
          notifications={notifications}
          collapsed={collapsed}
          onToggleCollapsed={toggle}
        />
        <main className="flex-1 overflow-x-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full min-w-0 max-w-[1600px] animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
