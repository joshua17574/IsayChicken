import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { AddSlicingMultiRow } from "@/components/slicing/add-slicing-multi-row";
import { Button } from "@/components/ui/button";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listStandardPackOptions } from "@/server/slicing";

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
          title="Add New Slicing"
          icon={<Plus className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to add slicing records.
        </div>
      </div>
    );
  }

  const standards = await listStandardPackOptions();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Add New Slicing"
        description="Record multiple slicing entries and automatically calculate packs, butal, and variance."
        icon={<Plus className="h-6 w-6" />}
        actions={
          <Button variant="secondary" asChild>
            <a href="/slicing/history">Back to History</a>
          </Button>
        }
      />
      <AddSlicingMultiRow standards={standards} />
    </div>
  );
}
