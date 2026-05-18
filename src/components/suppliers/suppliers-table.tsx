"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { SupplierForm } from "@/components/suppliers/supplier-form";
import { deleteSupplier } from "@/server/suppliers";
import type { SerializedSupplier } from "@/types";

export function SuppliersTable({
  suppliers,
}: {
  suppliers: SerializedSupplier[];
}) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(s: SerializedSupplier) {
    if (!window.confirm("Delete this supplier?")) return;
    setDeletingId(s.id);
    try {
      const result = await deleteSupplier(s.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${s.name}`);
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
            <th className="border border-slate-300 px-3 py-2 font-semibold">Email</th>
            <th className="border border-slate-300 px-3 py-2 font-semibold">Phone</th>
            <th className="border border-slate-300 px-3 py-2 font-semibold">Address</th>
            <th className="border border-slate-300 px-3 py-2 font-semibold">Action</th>
          </tr>
        </thead>
        <tbody>
          {suppliers.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                className="border border-slate-300 px-3 py-6 text-slate-500"
              >
                No suppliers found.
              </td>
            </tr>
          ) : (
            suppliers.map((s, idx) => (
              <tr
                key={s.id}
                className={[
                  "transition-colors hover:bg-slate-100",
                  idx % 2 === 0 ? "bg-white" : "bg-slate-50",
                ].join(" ")}
              >
                <td className="border border-slate-300 px-3 py-2 text-slate-900">
                  {s.name}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-slate-700">
                  {s.email || ""}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-slate-700">
                  {s.phone || ""}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-slate-700">
                  {s.address || ""}
                </td>
                <td className="border border-slate-300 px-3 py-2">
                  <div className="flex items-center justify-center gap-1.5">
                    <SupplierForm
                      supplier={s}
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
                      disabled={deletingId === s.id}
                      onClick={() => handleDelete(s)}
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
