import { Factory } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { ProductionRunForm } from "@/components/production/production-run-form";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listRecipes } from "@/server/recipes";

export const dynamic = "force-dynamic";

export default async function NewProductionRunPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "kitchen"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    redirect("/production");
  }

  const params = await searchParams;
  const initialRecipeId = (params.recipeId ?? "").trim();

  const recipes = await listRecipes({ activeOnly: true });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Production"
        title="Record Production Run"
        description="Pick a recipe, confirm quantities and costs, then save the run."
        icon={<Factory className="h-6 w-6" />}
      />
      <ProductionRunForm
        recipes={recipes.items}
        initialRecipeId={initialRecipeId}
      />
    </div>
  );
}
