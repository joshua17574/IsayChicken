import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { StockMovementLogTable } from "@/components/inventory/stock-movement-log-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { dbConnect, isDbConfigured } from "@/lib/mongodb";
import { serializeInventoryLog, serializeProduct } from "@/lib/serializers";
import { formatCurrency } from "@/lib/utils";
import InventoryLog, { type InventoryLogDoc } from "@/models/InventoryLog";
import Product, { type ProductDoc } from "@/models/Product";
import { Types } from "mongoose";

export const dynamic = "force-dynamic";

export default async function BodegaInventoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) redirect("/dashboard");
  const { id } = await params;

  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Bodega Stock Movement Details
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to view bodega stock movement details.
        </div>
      </div>
    );
  }

  if (!Types.ObjectId.isValid(id)) notFound();

  await dbConnect();
  const productDoc = await Product.findById(id).lean<ProductDoc | null>();
  if (!productDoc) notFound();
  const product = serializeProduct(productDoc);

  const logs = await InventoryLog.find({ productId: id })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean<InventoryLogDoc[]>();
  const serialized = logs.map(serializeInventoryLog);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {product.name}
          </h2>
          <p className="text-sm text-slate-500">
            Category: {product.category || "—"} · Current Stock:{" "}
            {product.stock.toLocaleString()} · Price: {formatCurrency(product.price)}
          </p>
        </div>
        <Link
          href="/inventory/bodega"
          className="inline-flex h-9 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
        >
          Back
        </Link>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-2.5">
          <strong className="text-sm font-semibold text-slate-900">
            Stock Movement History
          </strong>
        </div>
        <div className="p-4">
          <StockMovementLogTable logs={serialized} />
        </div>
      </div>
    </div>
  );
}
