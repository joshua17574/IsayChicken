import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { AddSlicingPanel } from "@/components/slicing/add-slicing-panel";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listAvailableProducts } from "@/server/products";

export const dynamic = "force-dynamic";

export default async function AddSlicingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) {
    redirect("/slicing/history");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Add Slicing"
          icon={<Plus className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to add slicing records.
        </div>
      </div>
    );
  }

  const products = await listAvailableProducts();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Add Slicing"
        description="Record a new slicing batch. Saves to Slice History when submitted."
        icon={<Plus className="h-6 w-6" />}
      />
      <AddSlicingPanel products={products} />
    </div>
  );
}
