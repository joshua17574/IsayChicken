"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
} from "@/lib/constants";
import { fromDecimalString, toDecimalString } from "@/lib/money";
import {
  createExpenseBodega,
  updateExpenseBodega,
} from "@/server/expensesBodega";
import type { SerializedExpenseBodega } from "@/types";

function todayDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toDateInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function ExpenseBodegaForm({
  expense,
}: {
  expense?: SerializedExpenseBodega;
}) {
  const router = useRouter();
  const isEdit = Boolean(expense);
  const [name, setName] = useState(expense?.name ?? "");
  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? "Other",
  );
  const [expenseDate, setExpenseDate] = useState(
    expense ? toDateInput(expense.expenseDate) : todayDate(),
  );
  const [amount, setAmount] = useState(
    expense ? toDecimalString(expense.amount) : "",
  );
  const [remarks, setRemarks] = useState(expense?.remarks ?? "");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!expenseDate) {
      toast.error("Date is required");
      return;
    }
    const numericAmount = fromDecimalString(amount || "0");
    if (numericAmount <= 0) {
      toast.error("Amount must be greater than zero");
      return;
    }
    setLoading(true);
    try {
      const result =
        isEdit && expense
          ? await updateExpenseBodega(expense.id, {
              name: name.trim(),
              category,
              expenseDate,
              amount: numericAmount,
              remarks,
            })
          : await createExpenseBodega({
              name: name.trim(),
              category,
              expenseDate,
              amount: numericAmount,
              remarks,
            });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Expense updated" : "Expense saved");
      router.push("/expenses");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <Label className="text-xs">
              Name <span className="text-red-500">*</span>
            </Label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Gas allowance"
              required
            />
          </div>
          <div className="md:col-span-3">
            <Label className="text-xs">
              Category <span className="text-red-500">*</span>
            </Label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ExpenseCategory)
              }
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              required
            >
              {EXPENSE_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {EXPENSE_CATEGORY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <Label className="text-xs">
              Date <span className="text-red-500">*</span>
            </Label>
            <Input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              required
            />
          </div>
          <div className="md:col-span-2">
            <Label className="text-xs">
              Amount (₱) <span className="text-red-500">*</span>
            </Label>
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>
          <div className="md:col-span-12">
            <Label className="text-xs">Remarks</Label>
            <Input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional notes"
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/expenses")}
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
            {isEdit ? "Update Expense" : "Save Expense"}
          </Button>
        </div>
      </form>
    </div>
  );
}
