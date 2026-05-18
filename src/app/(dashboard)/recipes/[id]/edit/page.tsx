import { ChefHat } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listAvailableProducts } from "@/server/products";
import { getRecipe } from "@/server/recipes";

export const dynamic = "force-dynamic";

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) {
    redirect("/recipes");
  }
  if (!(await isDbConfigured())) {
    redirect("/recipes");
  }

  const { id } = await params;
  const [recipe, products] = await Promise.all([
    getRecipe(id),
    listAvailableProducts(),
  ]);
  if (!recipe) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Production"
        title={`Edit Recipe — ${recipe.name}`}
        description="Update the ingredient breakdown for this recipe."
        icon={<ChefHat className="h-6 w-6" />}
      />
      <RecipeForm recipe={recipe} products={products} />
    </div>
  );
}
