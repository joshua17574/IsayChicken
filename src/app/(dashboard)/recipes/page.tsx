import { ChefHat, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { RecipesTable } from "@/components/recipes/recipes-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listRecipes } from "@/server/recipes";

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "kitchen"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Production"
          title="Recipes (Cost to Produce)"
          icon={<ChefHat className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage recipes.
        </div>
      </div>
    );
  }

  const result = await listRecipes();
  const canManage = canAccess(user.role, ["admin", "manager"]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Production"
        title="Recipes (Cost to Produce)"
        description="Define ingredient-level recipes (e.g. marinades) and the live cost per output unit."
        icon={<ChefHat className="h-6 w-6" />}
        actions={
          canManage ? (
            <Button asChild>
              <Link href="/recipes/new">
                <Plus className="h-4 w-4" /> Add Recipe
              </Link>
            </Button>
          ) : null
        }
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">All Recipes</CardTitle>
          <span className="text-xs text-muted-foreground">
            {result.total} {result.total === 1 ? "recipe" : "recipes"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <RecipesTable rows={result.items} />
        </CardContent>
      </Card>
    </div>
  );
}
