"use client";

import {
  Check,
  ChevronsUpDown,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createSliceRecordsBulk } from "@/server/slicing";
import type {
  SliceRecordFormInput,
  StandardPackOption,
} from "@/server/slicing";

type SlicingRow = {
  standardId: string;
  wholeChickenId: string;
  wholeChickenName: string;
  productId: string;
  productName: string;
  standardPacking: number;
  standardSlice: number;

  bags: string;
  heads: string;
  kilos: string;
  actualSlicedPcs: string;
};

const emptyRow: SlicingRow = {
  standardId: "",
  wholeChickenId: "",
  wholeChickenName: "",
  productId: "",
  productName: "",
  standardPacking: 0,
  standardSlice: 0,
  bags: "0",
  heads: "0",
  kilos: "0",
  actualSlicedPcs: "0",
};

function numberValue(value: string | number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function calculateRow(row: SlicingRow) {
  const heads = numberValue(row.heads);
  const actualSlicedPcs = numberValue(row.actualSlicedPcs);
  const standardSlice = numberValue(row.standardSlice);
  const standardPacking = numberValue(row.standardPacking);

  const totalStdPcs = heads * standardSlice;
  const actualPacks =
    standardPacking > 0 ? Math.floor(actualSlicedPcs / standardPacking) : 0;
  const butal = standardPacking > 0 ? actualSlicedPcs % standardPacking : 0;
  const variance = actualSlicedPcs - totalStdPcs;

  return { totalStdPcs, actualPacks, butal, variance };
}

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function StandardPicker({
  standards,
  value,
  onSelect,
}: {
  standards: StandardPackOption[];
  value: string;
  onSelect: (standard: StandardPackOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!open) return;
      const target = event.target as Node;
      if (containerRef.current && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const selected = standards.find((standard) => standard.id === value);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return standards;
    return standards.filter((standard) => {
      const haystack = [
        standard.wholeChickenName,
        standard.productName,
        standard.chickenSizeType,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [standards, query]);

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="outline"
        role="combobox"
        aria-expanded={open}
        className="h-11 w-full justify-between bg-white"
        onClick={() => setOpen((s) => !s)}
      >
        {selected ? (
          <span className="truncate">
            {selected.wholeChickenName} → {selected.productName}
          </span>
        ) : (
          <span className="text-muted-foreground">Select standard...</span>
        )}
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </Button>

      {open && (
        <div className="absolute z-30 mt-1 w-full max-w-[520px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft-lg">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search standard, whole chicken, product..."
              className="h-8 w-full border-0 bg-transparent text-sm outline-none focus:ring-0"
            />
          </div>

          <div className="max-h-72 overflow-y-auto scrollbar-thin py-1">
            {filtered.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                No standard found.
              </p>
            ) : (
              filtered.map((standard) => (
                <button
                  type="button"
                  key={standard.id}
                  onClick={() => {
                    onSelect(standard);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-emerald-50/70 focus:outline-none focus:bg-emerald-50/70",
                  )}
                >
                  <Check
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      value === standard.id
                        ? "text-brand-700 opacity-100"
                        : "opacity-0",
                    )}
                  />
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="font-semibold text-slate-900">
                      {standard.wholeChickenName} → {standard.productName}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="secondary">
                        Std Slice: {standard.standardSlice}
                      </Badge>
                      <Badge variant="secondary">
                        Std Pack: {standard.standardPacking}
                      </Badge>
                      {standard.chickenSizeType &&
                      standard.chickenSizeType !== "-" ? (
                        <Badge variant="outline">
                          {standard.chickenSizeType}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AddSlicingMultiRow({
  standards,
  returnTo = "/slicing/history",
}: {
  standards: StandardPackOption[];
  returnTo?: string;
}) {
  const router = useRouter();

  const [slicingDate, setSlicingDate] = useState(todayDateInput());
  const [slicer, setSlicer] = useState("");
  const [packer, setPacker] = useState("");
  const [rows, setRows] = useState<SlicingRow[]>([{ ...emptyRow }]);
  const [isSaving, setIsSaving] = useState(false);

  const totals = useMemo(() => {
    return rows.reduce(
      (sum, row) => {
        const computed = calculateRow(row);
        return {
          heads: sum.heads + numberValue(row.heads),
          kilos: sum.kilos + numberValue(row.kilos),
          totalStdPcs: sum.totalStdPcs + computed.totalStdPcs,
          actualSlicedPcs:
            sum.actualSlicedPcs + numberValue(row.actualSlicedPcs),
          packs: sum.packs + computed.actualPacks,
          variance: sum.variance + computed.variance,
        };
      },
      {
        heads: 0,
        kilos: 0,
        totalStdPcs: 0,
        actualSlicedPcs: 0,
        packs: 0,
        variance: 0,
      },
    );
  }, [rows]);

  function updateRow(index: number, field: keyof SlicingRow, value: string) {
    setRows((current) => {
      const next = [...current];
      next[index] = { ...next[index]!, [field]: value };
      return next;
    });
  }

  function selectStandard(index: number, standard: StandardPackOption) {
    setRows((current) => {
      const next = [...current];
      next[index] = {
        ...next[index]!,
        standardId: standard.id,
        wholeChickenId: standard.wholeChickenId,
        wholeChickenName: standard.wholeChickenName,
        productId: standard.productId,
        productName: standard.productName,
        standardPacking: numberValue(standard.standardPacking),
        standardSlice: numberValue(standard.standardSlice),
      };
      return next;
    });
  }

  function addRow() {
    setRows((current) => [...current, { ...emptyRow }]);
  }

  function removeRow(index: number) {
    setRows((current) => {
      if (current.length === 1) return current;
      return current.filter((_, rowIndex) => rowIndex !== index);
    });
  }

  async function saveAll() {
    if (!slicingDate) {
      toast.error("Slicing date is required.");
      return;
    }
    if (!slicer.trim()) {
      toast.error("Slicer name is required.");
      return;
    }
    if (!packer.trim()) {
      toast.error("Packer name is required.");
      return;
    }

    const validRows = rows.filter(
      (row) =>
        row.standardId &&
        numberValue(row.heads) > 0 &&
        numberValue(row.actualSlicedPcs) > 0,
    );

    if (validRows.length === 0) {
      toast.error("Add at least one valid slicing row.");
      return;
    }

    setIsSaving(true);
    try {
      const slicingDateIso = new Date(`${slicingDate}T00:00:00`).toISOString();
      const payload: SliceRecordFormInput[] = validRows.map((row) => {
        const computed = calculateRow(row);
        return {
          productionNumber: "",
          mainProductId: row.wholeChickenId,
          mainProductName: row.wholeChickenName,
          slicedProductId: row.productId,
          slicedProductName: row.productName,
          quantityToSlice: numberValue(row.heads),
          actualSlicedPcs: numberValue(row.actualSlicedPcs),
          standardPacking: numberValue(row.standardPacking),
          actualPacks: computed.actualPacks,
          variance: computed.variance,
          kilos: numberValue(row.kilos),
          bags: numberValue(row.bags),
          butal: computed.butal,
          marinadeCost: 0,
          packagingCost: 0,
          laborCost: 0,
          otherCost: 0,
          outputs: [],
          slicingDate: slicingDateIso,
          slicer: slicer.trim(),
          packer: packer.trim(),
        };
      });

      const result = await createSliceRecordsBulk(payload);

      if (result.ok) {
        toast.success(
          `Saved ${result.savedCount} slicing record${
            result.savedCount === 1 ? "" : "s"
          }.`,
        );
        router.push(returnTo);
        router.refresh();
        return;
      }

      const firstError = result.rowResults.find((r) => !r.ok);
      const message =
        firstError && !firstError.ok
          ? `Row ${firstError.index + 1}: ${firstError.error}`
          : "Failed to save slicing records.";

      if (result.savedCount > 0) {
        toast.error(
          `Saved ${result.savedCount} of ${payload.length}. ${message}`,
        );
        router.refresh();
      } else {
        toast.error(message);
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save slicing records.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const hasStandards = standards.length > 0;

  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm">
      <CardHeader className="border-b">
        <CardTitle>New Slicing Records</CardTitle>
      </CardHeader>

      <CardContent className="space-y-5 p-5">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2">
            <Label>Slicing Date</Label>
            <Input
              type="date"
              value={slicingDate}
              onChange={(event) => setSlicingDate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Slicer</Label>
            <Input
              value={slicer}
              onChange={(event) => setSlicer(event.target.value)}
              placeholder="Enter slicer name"
            />
          </div>
          <div className="space-y-2">
            <Label>Packer</Label>
            <Input
              value={packer}
              onChange={(event) => setPacker(event.target.value)}
              placeholder="Enter packer name"
            />
          </div>
        </div>

        {!hasStandards ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No standard packs defined yet. Add a standard pack first in{" "}
            <a
              href="/slicing/standard-packs"
              className="font-semibold text-amber-900 underline"
            >
              Slicing → Standard Packs
            </a>
            .
          </div>
        ) : (
          <div className="space-y-4">
            {rows.map((row, index) => {
              const computed = calculateRow(row);
              return (
                <div
                  key={index}
                  className="rounded-2xl border-l-4 border-l-brand-600 bg-white p-4 shadow-sm ring-1 ring-slate-200"
                >
                  <div className="grid gap-4 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
                    <div className="space-y-2">
                      <Label>Standard</Label>
                      <StandardPicker
                        standards={standards}
                        value={row.standardId}
                        onSelect={(standard) =>
                          selectStandard(index, standard)
                        }
                      />
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Badge variant="secondary">
                          Std Slice: {row.standardSlice}
                        </Badge>
                        <Badge variant="secondary">
                          Std Pack: {row.standardPacking}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Bags</Label>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={row.bags}
                        onChange={(event) =>
                          updateRow(index, "bags", event.target.value)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Heads</Label>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={row.heads}
                        onChange={(event) =>
                          updateRow(index, "heads", event.target.value)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Kilos</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.kilos}
                        onChange={(event) =>
                          updateRow(index, "kilos", event.target.value)
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Total Std. PCS</Label>
                      <Input value={computed.totalStdPcs} disabled />
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]">
                    <div className="space-y-2">
                      <Label>Actual Sliced PCS</Label>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={row.actualSlicedPcs}
                        onChange={(event) =>
                          updateRow(
                            index,
                            "actualSlicedPcs",
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Standard Packing</Label>
                      <Input value={row.standardPacking} disabled />
                    </div>

                    <div className="space-y-2">
                      <Label>Actual Packs</Label>
                      <Input value={computed.actualPacks} disabled />
                    </div>

                    <div className="space-y-2">
                      <Label>Butal</Label>
                      <Input value={computed.butal} disabled />
                    </div>

                    <div className="space-y-2">
                      <Label>Variance</Label>
                      <Input
                        value={computed.variance}
                        disabled
                        className={
                          computed.variance < 0
                            ? "font-bold text-rose-600"
                            : computed.variance > 0
                              ? "font-bold text-emerald-700"
                              : ""
                        }
                      />
                    </div>

                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="outline"
                        className="border-rose-300 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => removeRow(index)}
                        disabled={rows.length === 1}
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Button
          type="button"
          variant="secondary"
          className="w-full rounded-xl"
          onClick={addRow}
          disabled={!hasStandards}
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Row
        </Button>

        <div className="flex flex-wrap gap-3 rounded-2xl bg-slate-50 p-4">
          <Badge variant="outline" className="px-4 py-2 text-sm">
            Total Heads: {totals.heads.toLocaleString()}
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm">
            Total Kilos:{" "}
            {totals.kilos.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm">
            Total Std PCS: {totals.totalStdPcs.toLocaleString()}
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm">
            Total Actual PCS: {totals.actualSlicedPcs.toLocaleString()}
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm">
            Total Packs: {totals.packs.toLocaleString()}
          </Badge>
          <Badge variant="outline" className="px-4 py-2 text-sm">
            Total Variance: {totals.variance.toLocaleString()}
          </Badge>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isSaving}
            onClick={() => router.push(returnTo)}
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="success"
            disabled={isSaving || !hasStandards}
            onClick={saveAll}
          >
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save All
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
