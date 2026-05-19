"use client";

import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PRODUCT_UNITS,
  PRODUCT_UNIT_LABELS,
  type ProductUnit,
} from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import {
  createRecipe,
  updateRecipe,
  type RecipeFormInput,
} from "@/server/recipes";
import type { SerializedProduct, SerializedRecipe } from "@/types";

type IngredientRow = {
  productId: string;
  productName: string;
  quantity: string;
  unit: ProductUnit;
  unitCost: string;
};

function asRows(recipe?: SerializedRecipe): IngredientRow[] {
  if (!recipe || recipe.ingredients.length === 0) {
    return [
      { productId: "", productName: "", quantity: "0", unit: "piece", unitCost: "0" },
    ];
  }
  return recipe.ingredients.map((ing) => ({
    productId: ing.productId ?? "",
    productName: ing.productName,
    quantity: String(ing.quantity),
    unit: ing.unit,
    unitCost: String(ing.unitCost ?? 0),
  }));
}

export function RecipeForm({
  recipe,
  products,
}: {
  recipe?: SerializedRecipe;
  products: SerializedProduct[];
}) {
  const router = useRouter();
  const isEdit = Boolean(recipe);
  const [name, setName] = useState(recipe?.name ?? "");
  const [description, setDescription] = useState(recipe?.description ?? "");
  const [outputProductId, setOutputProductId] = useState(
    recipe?.outputProductId ?? "",
  );
  const [outputProductName, setOutputProductName] = useState(
    recipe?.outputProductName ?? "",
  );
  const [outputUnit, setOutputUnit] = useState<ProductUnit>(
    recipe?.outputUnit ?? "bag",
  );
  const [batchYield, setBatchYield] = useState(
    recipe ? String(recipe.batchYield) : "1",
  );
  const [active, setActive] = useState(recipe?.active ?? true);
  const [rows, setRows] = useState<IngredientRow[]>(asRows(recipe));
  const [loading, setLoading] = useState(false);

  const productMap = useMemo(() => {
    const map = new Map<string, SerializedProduct>();
    for (const product of products) map.set(product.id, product);
    return map;
  }, [products]);

  const totalBatchCost = useMemo(() => {
    let total = 0;
    for (const row of rows) {
      const quantity = Number(row.quantity) || 0;
      if (row.productId) {
        const product = productMap.get(row.productId);
        if (product) total += (product.cost ?? 0) * quantity;
      } else {
        total += (Number(row.unitCost) || 0) * quantity;
      }
    }
    return total;
  }, [rows, productMap]);

  const yieldNumber = Number(batchYield) || 0;
  const costPerOutputUnit = yieldNumber > 0 ? totalBatchCost / yieldNumber : 0;

  function updateRow(index: number, patch: Partial<IngredientRow>) {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  }

  function addRow() {
    setRows((prev) => [
      ...prev,
      { productId: "", productName: "", quantity: "0", unit: "piece", unitCost: "0" },
    ]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Recipe name is required");
      return;
    }
    if (yieldNumber <= 0) {
      toast.error("Batch yield must be greater than zero");
      return;
    }
    const ingredients = rows
      .map((row) => ({
        productId: row.productId,
        productName: row.productName.trim(),
        quantity: Number(row.quantity) || 0,
        unit: row.unit,
        unitCost: Number(row.unitCost) || 0,
      }))
      .filter((row) => row.productName.length > 0);
    if (ingredients.length === 0) {
      toast.error("Add at least one ingredient");
      return;
    }
    const payload: RecipeFormInput = {
      name: name.trim(),
      description,
      outputProductId,
      outputProductName: outputProductName.trim(),
      outputUnit,
      batchYield: yieldNumber,
      ingredients,
      active,
      branchId: recipe?.branchId ?? "main",
    };
    setLoading(true);
    try {
      const result =
        isEdit && recipe
          ? await updateRecipe(recipe.id, payload)
          : await createRecipe(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Recipe updated" : "Recipe saved");
      router.push("/recipes");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-6">
          <Label className="text-xs">
            Recipe Name <span className="text-red-500">*</span>
          </Label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lechon Marinade"
            required
          />
        </div>
        <div className="md:col-span-6">
          <Label className="text-xs">Description</Label>
          <Input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What this recipe produces"
          />
        </div>
        <div className="md:col-span-5">
          <Label className="text-xs">Output Product (optional)</Label>
          <select
            value={outputProductId}
            onChange={(e) => {
              const id = e.target.value;
              setOutputProductId(id);
              const product = productMap.get(id);
              if (product) {
                setOutputProductName(product.name);
                setOutputUnit(product.unit);
              }
            }}
            className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="">— Linked to no product —</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <Label className="text-xs">Output Name</Label>
          <Input
            type="text"
            value={outputProductName}
            onChange={(e) => setOutputProductName(e.target.value)}
            placeholder="e.g. Lechon Marinade"
          />
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Batch Yield</Label>
          <Input
            type="number"
            inputMode="decimal"
            step="0.0001"
            min="0.0001"
            value={batchYield}
            onChange={(e) => setBatchYield(e.target.value)}
            required
          />
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Output Unit</Label>
          <select
            value={outputUnit}
            onChange={(e) => setOutputUnit(e.target.value as ProductUnit)}
            className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            {PRODUCT_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {PRODUCT_UNIT_LABELS[unit]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <Label className="text-xs">
            Ingredients <span className="text-red-500">*</span>
          </Label>
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="h-3.5 w-3.5" /> Add ingredient
          </Button>
        </div>
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-2 py-2">Ingredient</th>
                <th className="px-2 py-2" style={{ width: 160 }}>
                  Qty
                </th>
                <th className="px-2 py-2" style={{ width: 140 }}>
                  Unit
                </th>
                <th className="px-2 py-2 text-right" style={{ width: 140 }}>
                  Unit Cost
                </th>
                <th className="px-2 py-2 text-right" style={{ width: 140 }}>
                  Line Total
                </th>
                <th className="px-2 py-2" style={{ width: 48 }} />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const product = row.productId
                  ? productMap.get(row.productId)
                  : undefined;
                const unitCost = product
                  ? (product.cost ?? 0)
                  : (Number(row.unitCost) || 0);
                const quantity = Number(row.quantity) || 0;
                const lineTotal = unitCost * quantity;
                return (
                  <tr
                    key={`${index}-${row.productId}`}
                    className="border-t border-slate-100"
                  >
                    <td className="px-2 py-1.5">
                      <select
                        value={row.productId}
                        onChange={(e) => {
                          const id = e.target.value;
                          const product = productMap.get(id);
                          updateRow(index, {
                            productId: id,
                            productName: product?.name ?? row.productName,
                            unit: product?.unit ?? row.unit,
                          });
                        }}
                        className="block h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                      >
                        <option value="">— Manual entry —</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                      {!row.productId ? (
                        <Input
                          type="text"
                          className="mt-1.5 h-9"
                          value={row.productName}
                          onChange={(e) =>
                            updateRow(index, { productName: e.target.value })
                          }
                          placeholder="Ingredient name"
                        />
                      ) : null}
                    </td>
                    <td className="px-2 py-1.5">
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.0001"
                        min="0"
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(index, { quantity: e.target.value })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          updateRow(index, {
                            unit: e.target.value as ProductUnit,
                          })
                        }
                        className="block h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                      >
                        {PRODUCT_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {PRODUCT_UNIT_LABELS[unit]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-700">
                      {row.productId ? (
                        formatCurrency(unitCost)
                      ) : (
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          value={row.unitCost}
                          onChange={(e) =>
                            updateRow(index, { unitCost: e.target.value })
                          }
                          className="h-9 text-right"
                          placeholder="0"
                        />
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(lineTotal)}
                    </td>
                    <td className="px-2 py-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 border-red-200 text-red-700 hover:bg-red-50"
                        onClick={() => removeRow(index)}
                        title="Remove ingredient"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50 text-sm">
                <td colSpan={4} className="px-2 py-2 text-right font-semibold">
                  Total batch cost
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums font-bold">
                  {formatCurrency(totalBatchCost)}
                </td>
                <td />
              </tr>
              <tr className="bg-slate-50 text-sm">
                <td colSpan={4} className="px-2 py-2 text-right font-semibold">
                  Cost per {PRODUCT_UNIT_LABELS[outputUnit].toLowerCase()}
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums font-bold text-brand-700">
                  {formatCurrency(costPerOutputUnit)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Active (available for production runs)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/recipes")}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? "Update Recipe" : "Save Recipe"}
          </Button>
        </div>
      </div>
    </form>
  );
}
