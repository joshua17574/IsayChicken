"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { add, applyPercent, asMoney, mul, sub } from "@/lib/money";
import type { SerializedProduct } from "@/types";

import { moneyInputOrZero } from "./pos-utils";

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  cost: number;
  quantity: number;
  note: string;
  discount: number;
};

export type PosCart = ReturnType<typeof usePosCart>;

/**
 * Owns the POS cart's items and exposes mutations + derived totals.
 * Separating this from the screen keeps `pos-screen.tsx` focused on
 * orchestration and the order form, not cart bookkeeping.
 */
export function usePosCart(taxPercent: number) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);

  function addProduct(product: SerializedProduct) {
    setItems((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error(`${product.name} only has ${product.stock} in stock`);
          return prev;
        }
        return prev.map((c) =>
          c.productId === product.id
            ? { ...c, quantity: c.quantity + 1 }
            : c,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          cost: product.cost,
          quantity: 1,
          note: "",
          discount: 0,
        },
      ];
    });
  }

  function changeQty(id: string, delta: number) {
    setItems((prev) =>
      prev
        .map((c) =>
          c.productId === id
            ? { ...c, quantity: Math.max(1, c.quantity + delta) }
            : c,
        )
        .filter((c) => c.quantity > 0),
    );
  }

  function setItemNote(id: string, note: string) {
    setItems((prev) =>
      prev.map((c) => (c.productId === id ? { ...c, note } : c)),
    );
  }

  function setItemDiscount(id: string, value: string) {
    const itemDiscount = moneyInputOrZero(value);
    setItems((prev) =>
      prev.map((c) =>
        c.productId === id ? { ...c, discount: itemDiscount } : c,
      ),
    );
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((c) => c.productId !== id));
  }

  function reset() {
    setItems([]);
    setDiscount(0);
  }

  const lineSubtotal = (item: CartItem) => {
    const gross = mul(item.price, item.quantity);
    return item.discount >= gross ? asMoney(0) : sub(gross, item.discount);
  };
  const subtotal = add(...items.map(lineSubtotal));
  const taxable = discount >= subtotal ? asMoney(0) : sub(subtotal, discount);
  const tax = applyPercent(taxable, taxPercent);
  const total = add(taxable, tax);

  const quantityByProduct = useMemo(() => {
    const quantities = new Map<string, number>();
    for (const item of items) quantities.set(item.productId, item.quantity);
    return quantities;
  }, [items]);

  return {
    items,
    discount,
    setDiscount,
    addProduct,
    changeQty,
    setItemNote,
    setItemDiscount,
    removeItem,
    reset,
    lineSubtotal,
    subtotal,
    tax,
    total,
    quantityByProduct,
  };
}
