"use client";

import { Loader2, Plus, ShoppingCart, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  add,
  asMoney,
  fromDecimalString,
  mul,
  sub,
  toDecimalString,
} from "@/lib/money";
import { formatCurrency } from "@/lib/utils";
import { createSale } from "@/server/sales";
import type {
  SaleSource,
  SerializedCustomer,
  SerializedProduct,
} from "@/types";

type CartRow = {
  productId: string;
  productName: string;
  category: string;
  price: string;
  quantity: string;
  available: number;
};

function moneyInputOrZero(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return fromDecimalString("0");
  try {
    return fromDecimalString(trimmed);
  } catch {
    return fromDecimalString("0");
  }
}

function todayDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function SaleForm({
  customers,
  products,
  source = "bodega",
  title,
}: {
  customers: SerializedCustomer[];
  products: SerializedProduct[];
  source?: SaleSource;
  title: string;
}) {
  const router = useRouter();
  const [saleDate, setSaleDate] = useState(todayDate());
  const [customerId, setCustomerId] = useState("");
  const [discount, setDiscount] = useState("0");
  const [notes, setNotes] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [pendingQty, setPendingQty] = useState("1");
  const [rows, setRows] = useState<CartRow[]>([]);
  const [loading, setLoading] = useState(false);

  const grandTotal = useMemo(
    () =>
      add(
        ...rows.map((row) =>
          mul(moneyInputOrZero(row.price), Number(row.quantity) || 0),
        ),
      ),
    [rows],
  );

  const finalTotal = useMemo(() => {
    const discountValue = moneyInputOrZero(discount);
    return discountValue >= grandTotal
      ? asMoney(0)
      : sub(grandTotal, discountValue);
  }, [grandTotal, discount]);

  function handleAdd() {
    const product = products.find((p) => p.id === selectedProductId);
    if (!product) {
      toast.error("Select a product");
      return;
    }
    const qty = Number(pendingQty) || 0;
    if (qty <= 0) {
      toast.error("Enter a quantity greater than zero");
      return;
    }
    setRows((prev) => {
      const existing = prev.findIndex((row) => row.productId === product.id);
      if (existing >= 0) {
        return prev.map((row, i) =>
          i === existing
            ? {
                ...row,
                quantity: String((Number(row.quantity) || 0) + qty),
              }
            : row,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          category: product.category,
          price: toDecimalString(product.price),
          quantity: String(qty),
          available: product.stock,
        },
      ];
    });
    setSelectedProductId("");
    setPendingQty("1");
  }

  function updateRow(index: number, next: Partial<CartRow>) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...next } : row)),
    );
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) {
      toast.error("Select a customer");
      return;
    }
    if (!saleDate) {
      toast.error("Sale date is required");
      return;
    }
    if (rows.length === 0) {
      toast.error("Add at least one product to the cart");
      return;
    }
    setLoading(true);
    try {
      const items = rows.map((row) => {
        const quantity = Number(row.quantity) || 0;
        const price = moneyInputOrZero(row.price);
        return {
          productId: row.productId,
          productName: row.productName,
          category: row.category,
          quantity,
          price,
          lineTotal: mul(price, quantity),
          remarks: "",
        };
      });
      const result = await createSale({
        saleDate,
        customerId: customer.id,
        customerName: customer.name,
        source,
        items,
        discount: moneyInputOrZero(discount),
        notes,
        receiptNumber: "",
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Sale submitted");
      setRows([]);
      setDiscount("0");
      setNotes("");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const selectedPrice = selectedProduct?.price ?? 0;
  const selectedAvail = selectedProduct?.stock ?? 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center gap-2">
        <ShoppingCart className="h-4 w-4 text-brand-600" />
        <strong className="text-sm font-semibold text-slate-900">
          {title}
        </strong>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-3">
          <Label className="text-xs">Date</Label>
          <Input
            type="date"
            value={saleDate}
            onChange={(e) => setSaleDate(e.target.value)}
            required
          />
        </div>
        <div className="md:col-span-5">
          <Label className="text-xs">Customer</Label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
            className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="">-- Select customer --</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Discount (₱)</Label>
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Notes</Label>
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>

      <div className="my-4 h-px bg-slate-200" />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-6">
          <Label className="text-xs">Product</Label>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            <option value="">-- Select product --</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Avail (packs)</Label>
          <Input
            value={selectedProductId ? String(selectedAvail) : ""}
            readOnly
            className="bg-slate-100"
          />
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs">Price / Pack</Label>
          <Input
            value={selectedProductId ? formatCurrency(selectedPrice) : ""}
            readOnly
            className="bg-slate-100"
          />
        </div>
        <div className="md:col-span-1">
          <Label className="text-xs">Packs</Label>
          <Input
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            value={pendingQty}
            onChange={(e) => setPendingQty(e.target.value)}
          />
        </div>
        <div className="flex items-end md:col-span-1">
          <Button
            type="button"
            onClick={handleAdd}
            className="w-full bg-blue-600 text-white hover:bg-blue-700"
            title="Add to cart"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="my-4 overflow-x-auto">
        <table className="w-full table-auto border-collapse text-sm">
          <thead className="bg-slate-900 text-white">
            <tr>
              <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
                #
              </th>
              <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
                Product
              </th>
              <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
                Category
              </th>
              <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                Avail
              </th>
              <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                Packs
              </th>
              <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                Price/Pack
              </th>
              <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
                Line Total
              </th>
              <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="border border-slate-300 px-3 py-6 text-center text-slate-500"
                >
                  No items yet.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const qty = Number(row.quantity) || 0;
                const price = moneyInputOrZero(row.price);
                return (
                  <tr
                    key={row.productId}
                    className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                  >
                    <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                      {row.productName}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                      {row.category}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                      {row.available}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle">
                      <Input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        step="1"
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(idx, { quantity: e.target.value })
                        }
                        className="ml-auto h-9 w-20 text-right"
                      />
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle">
                      <Input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={row.price}
                        onChange={(e) =>
                          updateRow(idx, { price: e.target.value })
                        }
                        className="ml-auto h-9 w-24 text-right"
                      />
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right align-middle font-semibold text-slate-900">
                      {formatCurrency(mul(price, qty))}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 align-middle">
                      <Button
                        type="button"
                        size="sm"
                        className="bg-red-600 text-white hover:bg-red-700"
                        onClick={() => removeRow(idx)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="text-sm text-slate-600">
          Subtotal: {formatCurrency(grandTotal)}
        </div>
        <div className="text-base font-bold text-slate-900">
          Grand Total: {formatCurrency(finalTotal)}
        </div>
        <Button
          type="submit"
          disabled={loading || rows.length === 0}
          className="bg-emerald-600 text-white hover:bg-emerald-700"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Submit Sale
        </Button>
      </div>
    </form>
  );
}
