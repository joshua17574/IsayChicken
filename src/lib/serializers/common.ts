import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/constants";

const EXPENSE_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);

export function normalizeExpenseCategory(value: unknown): ExpenseCategory {
  if (typeof value === "string" && EXPENSE_CATEGORY_SET.has(value)) {
    return value as ExpenseCategory;
  }
  return "Other";
}

export function id(v: unknown): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  return String(v);
}
