import { ChefHat } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listAvailableProducts } from "@/server/products";

export const dynamic = "force-dynamic";

export default async function NewRecipePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) {
    redirect("/recipes");
  }
  if (!(await isDbConfigured())) {
    redirect("/recipes");
  }

  const products = await listAvailableProducts();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Production"
        title="New Recipe"
        description="Capture the ingredient breakdown for a production batch."
        icon={<ChefHat className="h-6 w-6" />}
      />
      <RecipeForm products={products} />
    </div>
  );
}
