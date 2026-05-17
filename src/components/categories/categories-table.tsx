"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { CategoryForm } from "@/components/categories/category-form";
import { deleteCategory } from "@/server/categories";
import type { SerializedCategory } from "@/types";

export function CategoriesTable({
  categories,
}: {
  categories: SerializedCategory[];
}) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(c: SerializedCategory) {
    if (!window.confirm("Delete this category?")) return;
    setDeletingId(c.id);
    try {
      const result = await deleteCategory(c.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${c.name}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse border border-slate-300 text-center text-sm">
        <thead>
          <tr className="bg-slate-900 text-white">
            <th className="border border-slate-300 px-3 py-2 font-semibold">Name</th>
            <th className="border border-slate-300 px-3 py-2 font-semibold">Description</th>
            <th className="border border-slate-300 px-3 py-2 font-semibold">Action</th>
          </tr>
        </thead>
        <tbody>
          {categories.length === 0 ? (
            <tr>
              <td
                colSpan={3}
                className="border border-slate-300 px-3 py-6 text-slate-500"
              >
                No categories found.
              </td>
            </tr>
          ) : (
            categories.map((c, idx) => (
              <tr
                key={c.id}
                className={[
                  "transition-colors hover:bg-slate-100",
                  idx % 2 === 0 ? "bg-white" : "bg-slate-50",
                ].join(" ")}
              >
                <td className="border border-slate-300 px-3 py-2 text-slate-900">
                  {c.name}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-slate-700">
                  {c.description || ""}
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  <div className="flex items-center justify-center gap-1.5">
                    <CategoryForm
                      category={c}
                      trigger={
                        <button
                          type="button"
                          title="Edit"
                          className="inline-flex h-8 items-center justify-center rounded-md bg-amber-400 px-2 text-white shadow-sm transition-colors hover:bg-amber-500"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      }
                    />
                    <button
                      type="button"
                      title="Delete"
                      disabled={deletingId === c.id}
                      onClick={() => handleDelete(c)}
                      className="inline-flex h-8 items-center justify-center rounded-md bg-red-600 px-2 text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
