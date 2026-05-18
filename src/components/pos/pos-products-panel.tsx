"use client";

import { Search } from "lucide-react";
import { forwardRef, useMemo } from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { SerializedProduct } from "@/types";

import { PosProductCard } from "./pos-product-card";

export const PosProductsPanel = forwardRef<
  HTMLInputElement,
  {
    products: SerializedProduct[];
    activeCategory: string;
    onCategoryChange: (category: string) => void;
    search: string;
    onSearchChange: (search: string) => void;
    quantityByProduct: Map<string, number>;
    onAdd: (product: SerializedProduct) => void;
  }
>(function PosProductsPanel(
  {
    products,
    activeCategory,
    onCategoryChange,
    search,
    onSearchChange,
    quantityByProduct,
    onAdd,
  },
  searchRef,
) {
  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    products.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    let arr = products.filter((p) => p.available);
    if (activeCategory !== "All") {
      arr = arr.filter((p) => p.category === activeCategory);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      arr = arr.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
    }
    return arr;
  }, [products, activeCategory, search]);

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products by name or category…"
            className="h-11 pl-9 text-base"
          />
        </div>
      </div>
      <div className="scrollbar-thin -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-1">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onCategoryChange(c)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all",
              activeCategory === c
                ? "border-transparent bg-brand-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:text-brand-700",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      <ScrollArea className="flex-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        {filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No products match your filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((p) => (
              <PosProductCard
                key={p.id}
                product={p}
                quantityInCart={quantityByProduct.get(p.id) ?? 0}
                onAdd={onAdd}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
});
