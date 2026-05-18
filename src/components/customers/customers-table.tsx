"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { CustomerForm } from "@/components/customers/customer-form";
import { deleteCustomer } from "@/server/customers";
import type { SerializedCustomer } from "@/types";

export function CustomersTable({
  customers,
}: {
  customers: SerializedCustomer[];
}) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(c: SerializedCustomer) {
    if (!window.confirm("Delete this customer?")) return;
    setDeletingId(c.id);
    try {
      const result = await deleteCustomer(c.id);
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

  if (customers.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
        No customers found.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="w-full border-collapse text-center text-sm">
        <thead>
          <tr className="bg-slate-50 text-slate-700">
            <th className="border-b border-slate-200 px-3 py-2 font-semibold">Name</th>
            <th className="border-b border-slate-200 px-3 py-2 font-semibold">Email</th>
            <th className="border-b border-slate-200 px-3 py-2 font-semibold">Phone</th>
            <th className="border-b border-slate-200 px-3 py-2 font-semibold">Address</th>
            <th className="border-b border-slate-200 px-3 py-2 font-semibold">Type</th>
            <th className="border-b border-slate-200 px-3 py-2 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => (
            <tr
              key={c.id}
              className="border-b border-slate-100 last:border-b-0 transition-colors hover:bg-slate-50"
            >
              <td className="px-3 py-2 text-slate-900">{c.name}</td>
              <td className="px-3 py-2 text-slate-700">{c.email || ""}</td>
              <td className="px-3 py-2 text-slate-700">{c.phone || ""}</td>
              <td className="px-3 py-2 text-slate-700">{c.address || ""}</td>
              <td className="px-3 py-2 text-slate-700">{c.type}</td>
              <td className="px-3 py-2">
                <div className="flex items-center justify-center gap-1.5">
                  <CustomerForm
                    customer={c}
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
          ))}
        </tbody>
      </table>
    </div>
  );
}
