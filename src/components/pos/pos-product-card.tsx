"use client";

import { Badge } from "@/components/ui/badge";
import { cn, formatCurrency } from "@/lib/utils";
import type { SerializedProduct } from "@/types";

export function PosProductCard({
  product,
  quantityInCart,
  onAdd,
}: {
  product: SerializedProduct;
  quantityInCart: number;
  onAdd: (product: SerializedProduct) => void;
}) {
  const p = product;
  const low = p.stock > 0 && p.stock <= p.lowStockAlert;
  const oos = p.stock <= 0;
  const remainingStock = Math.max(0, p.stock - quantityInCart);
  const ceiling = Math.max(p.lowStockAlert * 4, p.stock, 1);
  const stockPct = Math.min(100, (remainingStock / ceiling) * 100);

  return (
    <button
      type="button"
      onClick={() => onAdd(p)}
      disabled={oos || remainingStock === 0}
      aria-label={`Add ${p.name} to cart, ${formatCurrency(p.price)}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
        oos && "cursor-not-allowed opacity-60 hover:translate-y-0",
      )}
    >
      {quantityInCart > 0 ? (
        <span className="animate-pop-in absolute right-2 top-2 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white shadow-md shadow-brand-600/30 ring-2 ring-white">
          ×{quantityInCart}
        </span>
      ) : null}
      <div className="relative mb-2 flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-50 to-brand-100/60">
        {p.imageUrl ? (
          <img
            src={p.imageUrl}
            alt={p.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="text-4xl transition-transform duration-300 group-hover:scale-110">
            🍗
          </span>
        )}
        {oos && (
          <Badge
            variant="destructive"
            className="absolute left-1.5 top-1.5 text-[10px] uppercase tracking-wider"
          >
            Sold out
          </Badge>
        )}
        {!oos && low && (
          <Badge
            variant="warning"
            className="absolute left-1.5 top-1.5 text-[10px] uppercase tracking-wider"
          >
            Low
          </Badge>
        )}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 flex h-7 translate-y-full items-center justify-center bg-gradient-to-t from-brand-600/95 to-brand-600/0 text-[11px] font-semibold text-white transition-transform duration-300 group-hover:translate-y-0"
        >
          + Add to cart
        </span>
      </div>
      <p className="line-clamp-2 text-sm font-semibold text-slate-900">
        {p.name}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{p.category}</p>
      <div className="mt-2 flex items-end justify-between">
        <span className="text-base font-bold text-brand-700">
          {formatCurrency(p.price)}
        </span>
        <div className="flex flex-col items-end gap-1">
          <span
            className={cn(
              "text-[10px] font-medium",
              oos
                ? "text-rose-600"
                : low
                ? "text-amber-600"
                : "text-muted-foreground",
            )}
          >
            {remainingStock} left
          </span>
          <span
            aria-hidden
            className="block h-1 w-12 overflow-hidden rounded-full bg-slate-100"
          >
            <span
              className={cn(
                "block h-full rounded-full transition-all",
                oos
                  ? "bg-rose-400"
                  : low
                  ? "bg-amber-500"
                  : "bg-brand-500",
              )}
              style={{ width: `${stockPct}%` }}
            />
          </span>
        </div>
      </div>
    </button>
  );
}
