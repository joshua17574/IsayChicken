import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_BRANCH_ID, getActiveBranchId } from "@/lib/branch";
import { dbConnect, isDbConfigured } from "@/lib/mongodb";
import { listLowStockProducts } from "@/server/inventory";
import { todayOrderStats } from "@/server/orders";
import Branch from "@/models/Branch";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  let lowStock: { id: string; name: string; stock: number }[] = [];
  let pendingOrders = 0;
  let branches = [{ branchId: DEFAULT_BRANCH_ID, name: "Main Branch" }];
  const activeBranchId = await getActiveBranchId();
  if (await isDbConfigured()) {
    try {
      await dbConnect();
      const [products, stats, branchDocs] = await Promise.all([
        listLowStockProducts(8),
        todayOrderStats(),
        Branch.find({ active: true }).select("branchId name").sort({ name: 1 }).lean(),
      ]);
      lowStock = products.map((p) => ({
        id: p.id,
        name: p.name,
        stock: p.stock,
      }));
      pendingOrders = stats.pendingOrders;
      branches = branchDocs.map((branch) => ({ branchId: branch.branchId, name: branch.name }));
    } catch {
      // best-effort — never block the shell on a notification fetch
    }
  }

  return (
    <AppShell
      user={user}
      notifications={{ lowStock, pendingOrders }}
      branches={branches}
      activeBranchId={activeBranchId}
    >
      {children}
    </AppShell>
  );
}
