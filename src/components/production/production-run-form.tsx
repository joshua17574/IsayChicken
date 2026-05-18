"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PRODUCT_UNIT_LABELS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import {
  buildProductionRunDraft,
  createProductionRun,
  type ProductionRunFormInput,
} from "@/server/productionRuns";
import type { SerializedRecipe } from "@/types";

type IngredientLine = {
  productId: string;
  productName: string;
  quantity: string;
  unit: ProductionRunFormInput["ingredients"][number]["unit"];
  unitCost: string;
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function ProductionRunForm({
  recipes,
  initialRecipeId = "",
}: {
  recipes: SerializedRecipe[];
  initialRecipeId?: string;
}) {
  const router = useRouter();
  const [recipeId, setRecipeId] = useState(initialRecipeId);
  const [recipeName, setRecipeName] = useState("");
  const [outputProductId, setOutputProductId] = useState("");
  const [outputProductName, setOutputProductName] = useState("");
  const [outputUnit, setOutputUnit] =
    useState<ProductionRunFormInput["outputUnit"]>("bag");
  const [batches, setBatches] = useState("1");
  const [yieldQuantity, setYieldQuantity] = useState("0");
  const [runDate, setRunDate] = useState(todayISO());
  const [runNumber, setRunNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<IngredientLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingDraft, setLoadingDraft] = useState(false);

  const totals = useMemo(() => {
    let totalCost = 0;
    for (const line of lines) {
      const qty = Number(line.quantity) || 0;
      const unitCost = Number(line.unitCost) || 0;
      totalCost += unitCost * qty;
    }
    const yieldNumber = Number(yieldQuantity) || 0;
    const costPerOutputUnit = yieldNumber > 0 ? totalCost / yieldNumber : 0;
    return { totalCost, costPerOutputUnit };
  }, [lines, yieldQuantity]);

  useEffect(() => {
    let cancelled = false;
    async function loadDraft() {
      if (!recipeId) {
        setLines([]);
        setRecipeName("");
        setOutputProductId("");
        setOutputProductName("");
        return;
      }
      setLoadingDraft(true);
      try {
        const batchesNumber = Math.max(0.0001, Number(batches) || 1);
        const result = await buildProductionRunDraft(recipeId, batchesNumber);
        if (cancelled) return;
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setRecipeName(result.draft.recipeName);
        setOutputProductId(result.draft.outputProductId);
        setOutputProductName(result.draft.outputProductName);
        setOutputUnit(result.draft.outputUnit);
        setYieldQuantity(String(result.draft.yieldQuantity));
        setLines(
          result.draft.ingredients.map((ing) => ({
            productId: ing.productId,
            productName: ing.productName,
            quantity: String(ing.quantity),
            unit: ing.unit,
            unitCost: String(ing.unitCost),
          })),
        );
      } finally {
        if (!cancelled) setLoadingDraft(false);
      }
    }
    void loadDraft();
    return () => {
      cancelled = true;
    };
  }, [recipeId, batches]);

  function updateLine(index: number, patch: Partial<IngredientLine>) {
    setLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, ...patch } : line)),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipeName.trim()) {
      toast.error("Recipe name is required");
      return;
    }
    if (lines.length === 0) {
      toast.error("Select a recipe to load ingredients");
      return;
    }
    const yieldNumber = Number(yieldQuantity) || 0;
    if (yieldNumber <= 0) {
      toast.error("Yield must be greater than zero");
      return;
    }
    const ingredients = lines.map((line) => {
      const quantity = Number(line.quantity) || 0;
      const unitCost = Number(line.unitCost) || 0;
      return {
        productId: line.productId,
        productName: line.productName,
        quantity,
        unit: line.unit,
        unitCost,
        totalCost: Math.round(unitCost * quantity),
      };
    });
    const totalCost = ingredients.reduce(
      (sum, ing) => sum + ing.totalCost,
      0,
    );
    const payload: ProductionRunFormInput = {
      runNumber,
      recipeId,
      recipeName: recipeName.trim(),
      outputProductId,
      outputProductName,
      outputUnit,
      batches: Number(batches) || 0,
      yieldQuantity: yieldNumber,
      ingredients,
      totalCost,
      costPerOutputUnit:
        yieldNumber > 0 ? Math.round(totalCost / yieldNumber) : 0,
      runDate,
      notes,
      branchId: "main",
    };
    setLoading(true);
    try {
      const result = await createProductionRun(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Production run recorded");
      router.push("/production");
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
        <div className="md:col-span-5">
          <Label className="text-xs">
            Recipe <span className="text-red-500">*</span>
          </Label>
          <select
            value={recipeId}
            onChange={(e) => setRecipeId(e.target.value)}
            className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="">— Choose a recipe —</option>
            {recipes.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name} ({recipe.batchYield}{" "}
                {PRODUCT_UNIT_LABELS[recipe.outputUnit]} / batch)
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Batches</Label>
          <Input
            type="number"
            inputMode="decimal"
            step="0.0001"
            min="0.0001"
            value={batches}
            onChange={(e) => setBatches(e.target.value)}
          />
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Yield</Label>
          <Input
            type="number"
            inputMode="decimal"
            step="0.0001"
            min="0"
            value={yieldQuantity}
            onChange={(e) => setYieldQuantity(e.target.value)}
          />
        </div>
        <div className="md:col-span-3">
          <Label className="text-xs">Run Date</Label>
          <Input
            type="date"
            value={runDate}
            onChange={(e) => setRunDate(e.target.value)}
          />
        </div>
        <div className="md:col-span-4">
          <Label className="text-xs">Run Number (optional)</Label>
          <Input
            type="text"
            value={runNumber}
            onChange={(e) => setRunNumber(e.target.value)}
            placeholder="e.g. PR-2026-001"
          />
        </div>
        <div className="md:col-span-8">
          <Label className="text-xs">Notes</Label>
          <Input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes"
          />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <Label className="text-xs">Ingredients consumed</Label>
          {loadingDraft ? (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading current
              costs...
            </span>
          ) : null}
        </div>
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-2 py-2">Ingredient</th>
                <th className="px-2 py-2" style={{ width: 140 }}>
                  Qty
                </th>
                <th className="px-2 py-2" style={{ width: 120 }}>
                  Unit
                </th>
                <th className="px-2 py-2 text-right" style={{ width: 140 }}>
                  Unit Cost
                </th>
                <th className="px-2 py-2 text-right" style={{ width: 140 }}>
                  Line Total
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-2 py-6 text-center text-slate-500"
                  >
                    Pick a recipe to pre-fill the ingredients.
                  </td>
                </tr>
              ) : (
                lines.map((line, index) => {
                  const qty = Number(line.quantity) || 0;
                  const unitCost = Number(line.unitCost) || 0;
                  const lineTotal = unitCost * qty;
                  return (
                    <tr
                      key={`${index}-${line.productId || line.productName}`}
                      className="border-t border-slate-100"
                    >
                      <td className="px-2 py-1.5 align-middle font-medium text-slate-900">
                        {line.productName}
                      </td>
                      <td className="px-2 py-1.5">
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.0001"
                          min="0"
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(index, { quantity: e.target.value })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5 align-middle text-slate-700">
                        {PRODUCT_UNIT_LABELS[line.unit]}
                      </td>
                      <td className="px-2 py-1.5">
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          value={line.unitCost}
                          onChange={(e) =>
                            updateLine(index, { unitCost: e.target.value })
                          }
                          className="text-right font-mono"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(lineTotal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50 text-sm">
                <td colSpan={4} className="px-2 py-2 text-right font-semibold">
                  Total cost
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums font-bold">
                  {formatCurrency(totals.totalCost)}
                </td>
              </tr>
              <tr className="bg-slate-50 text-sm">
                <td colSpan={4} className="px-2 py-2 text-right font-semibold">
                  Cost per {PRODUCT_UNIT_LABELS[outputUnit].toLowerCase()}
                </td>
                <td className="px-2 py-2 text-right font-mono tabular-nums font-bold text-brand-700">
                  {formatCurrency(totals.costPerOutputUnit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/production")}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={loading || lines.length === 0}
          className="bg-emerald-600 text-white hover:bg-emerald-700"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Production Run
        </Button>
      </div>
    </form>
  );
}
