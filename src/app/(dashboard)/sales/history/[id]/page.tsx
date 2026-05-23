import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { formatPesos } from "@/lib/money";
import { isDbConfigured } from "@/lib/mongodb";
import { getSale } from "@/server/sales";

export const dynamic = "force-dynamic";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default async function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sale Detail
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to view a sale.
        </div>
      </div>
    );
  }

  const { id } = await params;
  const sale = await getSale(id);
  if (!sale) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sale #{sale.receiptNumber}
        </h2>
        <Button asChild variant="outline">
          <Link href="/sales/history">
            <ArrowLeft className="h-4 w-4" /> Back to history
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-slate-500">
            Date
          </div>
          <div className="text-base font-semibold text-slate-900">
            {formatDate(sale.saleDate)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-slate-500">
            Customer
          </div>
          <div className="text-base font-semibold text-slate-900">
            {sale.customerName || "—"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-slate-500">
            User
          </div>
          <div className="text-base font-semibold text-slate-900">
            {sale.cashierName || "—"}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-2.5">
          <strong className="text-sm font-semibold text-slate-900">
            Items
          </strong>
        </div>
        <div className="overflow-x-auto p-4">
          <table className="w-full table-auto border-collapse text-sm">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
                  Product
                </th>
                <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
                  Category
                </th>
                <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                  Qty
                </th>
                <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                  Price
                </th>
                <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                  Line Total
                </th>
              </tr>
            </thead>
            <tbody>
              {sale.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-500"
                  >
                    No items in this sale.
                  </td>
                </tr>
              ) : (
                sale.items.map((item, idx) => (
                  <tr
                    key={`${item.productId ?? "x"}-${idx}`}
                    className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                  >
                    <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                      {item.productName}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                      {item.category}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                      {decFmt.format(item.quantity)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                      {formatPesos(item.price)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle font-semibold text-slate-900">
                      {formatPesos(item.lineTotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-semibold text-slate-900">
                <td
                  className="border border-slate-300 px-3 py-2 text-right"
                  colSpan={4}
                >
                  Subtotal
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  {formatPesos(sale.subtotal)}
                </td>
              </tr>
              {sale.discount > 0 ? (
                <tr className="bg-slate-100 font-semibold text-slate-900">
                  <td
                    className="border border-slate-300 px-3 py-2 text-right"
                    colSpan={4}
                  >
                    Discount
                  </td>
                  <td className="border border-slate-300 px-3 py-2 text-right">
                    -{formatPesos(sale.discount)}
                  </td>
                </tr>
              ) : null}
              <tr className="bg-amber-100 font-bold text-slate-900">
                <td
                  className="border border-slate-300 px-3 py-2 text-right"
                  colSpan={4}
                >
                  Total
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right">
                  ₱{formatPesos(sale.total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {sale.notes ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-slate-500">
            Notes
          </div>
          <div className="mt-1 whitespace-pre-line text-sm text-slate-700">
            {sale.notes}
          </div>
        </div>
      ) : null}
    </div>
  );
}
