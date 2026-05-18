"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { add, fromDecimalString, mul, toDecimalString } from "@/lib/money";
import { formatCurrency } from "@/lib/utils";
import { createSale } from "@/server/sales";
import type { SerializedCustomer, SerializedProduct } from "@/types";

type Row = {
  productId: string;
  productName: string;
  category: string;
  price: string;
  quantity: string;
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

function emptyRow(): Row {
  return {
    productId: "",
    productName: "",
    category: "",
    price: "",
    quantity: "",
  };
}

function todayDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function SaleGroceryForm({
  customers,
  products,
}: {
  customers: SerializedCustomer[];
  products: SerializedProduct[];
}) {
  const router = useRouter();
  const [saleDate, setSaleDate] = useState(todayDate());
  const [customerId, setCustomerId] = useState("");
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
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

  function updateRow(index: number, next: Partial<Row>) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...next } : row)),
    );
  }

  function handleProductChange(index: number, productId: string) {
    const found = products.find((p) => p.id === productId);
    if (!found) {
      updateRow(index, {
        productId: "",
        productName: "",
        category: "",
        price: "",
      });
      return;
    }
    updateRow(index, {
      productId: found.id,
      productName: found.name,
      category: found.category,
      price: toDecimalString(found.price),
    });
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(index: number) {
    setRows((prev) =>
      prev.length === 1 ? prev : prev.filter((_, i) => i !== index),
    );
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
    const items = rows
      .filter((row) => row.productName && Number(row.quantity) > 0)
      .map((row) => {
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
    if (items.length === 0) {
      toast.error("Add at least one item with a quantity");
      return;
    }
    setLoading(true);
    try {
      const result = await createSale({
        saleDate,
        customerId: customer.id,
        customerName: customer.name,
        source: "grocery",
        items,
        discount: 0,
        notes: "",
        receiptNumber: "",
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Sale saved");
      setRows([emptyRow()]);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <Label className="text-xs">Date of Sale</Label>
          <Input
            type="date"
            value={saleDate}
            onChange={(e) => setSaleDate(e.target.value)}
            required
          />
        </div>
        <div>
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
      </div>

      <div id="items-container" className="space-y-3">
        {rows.map((row, index) => (
          <div
            key={index}
            className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-12"
          >
            <div className="md:col-span-5">
              <Label className="text-xs">Product</Label>
              <select
                value={row.productId}
                onChange={(e) => handleProductChange(index, e.target.value)}
                required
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
              <Label className="text-xs">Price</Label>
              <Input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={row.price}
                onChange={(e) => updateRow(index, { price: e.target.value })}
                placeholder="0.00"
                required
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">Qty</Label>
              <Input
                type="number"
                inputMode="numeric"
                step="1"
                min="0"
                value={row.quantity}
                onChange={(e) =>
                  updateRow(index, { quantity: e.target.value })
                }
                placeholder="0"
                required
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">Subtotal</Label>
              <Input
                value={formatCurrency(
                  mul(moneyInputOrZero(row.price), Number(row.quantity) || 0),
                )}
                readOnly
                className="bg-slate-100"
              />
            </div>
            <div className="flex items-end md:col-span-1">
              <Button
                type="button"
                size="icon"
                variant="destructive"
                onClick={() => removeRow(index)}
                disabled={rows.length === 1}
                title="Remove item"
                className="w-full"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={addRow}
          className="bg-slate-600 text-white hover:bg-slate-700"
        >
          <Plus className="h-4 w-4" /> Add More
        </Button>
        <h4 className="text-lg font-bold text-slate-900">
          Total: {formatCurrency(grandTotal)}
        </h4>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          disabled={loading}
          className="bg-emerald-600 text-white hover:bg-emerald-700"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Save Sale
        </Button>
      </div>
    </form>
  );
}
