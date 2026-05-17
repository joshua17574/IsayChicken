import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import type { BranchOption } from "@/components/layout/branch-switcher";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_BRANCH_ID, getActiveBranchId } from "@/lib/branch";
import { dbConnect, isDbConfigured } from "@/lib/mongodb";
import { listLowStockProducts } from "@/server/inventory";
import { todayOrderStats } from "@/server/orders";
import Branch from "@/models/Branch";

type NotificationsData = {
  lowStock: { id: string; name: string; stock: number }[];
  pendingOrders: number;
};

const EMPTY_NOTIFICATIONS: NotificationsData = { lowStock: [], pendingOrders: 0 };
const DEFAULT_BRANCHES: BranchOption[] = [
  { branchId: DEFAULT_BRANCH_ID, name: "Main Branch" },
];

async function loadNotifications(): Promise<NotificationsData> {
  try {
    await dbConnect();
    const [products, stats] = await Promise.all([
      listLowStockProducts(8),
      todayOrderStats(),
    ]);
    return {
      lowStock: products.map((p) => ({ id: p.id, name: p.name, stock: p.stock })),
      pendingOrders: stats.pendingOrders,
    };
  } catch {
    return EMPTY_NOTIFICATIONS;
  }
}

async function loadBranches(): Promise<BranchOption[]> {
  try {
    await dbConnect();
    const branchDocs = await Branch.find({ active: true })
      .select("branchId name")
      .sort({ name: 1 })
      .lean();
    if (branchDocs.length === 0) return DEFAULT_BRANCHES;
    return branchDocs.map((branch) => ({
      branchId: branch.branchId,
      name: branch.name,
    }));
  } catch {
    return DEFAULT_BRANCHES;
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const activeBranchId = await getActiveBranchId();
  const dbReady = await isDbConfigured();

  // Kick off DB-backed fetches but do NOT await them here. Passing the
  // unresolved promises through to the client app shell lets the shell paint
  // immediately and stream in the notification badge + branch switcher via
  // <Suspense> when their data is ready.
  const notificationsPromise: Promise<NotificationsData> = dbReady
    ? loadNotifications()
    : Promise.resolve(EMPTY_NOTIFICATIONS);
  const branchesPromise: Promise<BranchOption[]> = dbReady
    ? loadBranches()
    : Promise.resolve(DEFAULT_BRANCHES);

  return (
    <AppShell
      user={user}
      notificationsPromise={notificationsPromise}
      branchesPromise={branchesPromise}
      activeBranchId={activeBranchId}
    >
      {children}
    </AppShell>
  );
}
