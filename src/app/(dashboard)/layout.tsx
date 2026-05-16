import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listLowStockProducts } from "@/server/inventory";
import { todayOrderStats } from "@/server/orders";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  let lowStock: { id: string; name: string; stock: number }[] = [];
  let pendingOrders = 0;
  if (await isDbConfigured()) {
    try {
      const [products, stats] = await Promise.all([
        listLowStockProducts(8),
        todayOrderStats(),
      ]);
      lowStock = products.map((p) => ({
        id: p.id,
        name: p.name,
        stock: p.stock,
      }));
      pendingOrders = stats.pendingOrders;
    } catch {
      // best-effort — never block the shell on a notification fetch
    }
  }

  return (
    <AppShell user={user} notifications={{ lowStock, pendingOrders }}>
      {children}
    </AppShell>
  );
}
