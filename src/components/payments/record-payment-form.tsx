"use client";

import { HandCoins, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fromDecimalString } from "@/lib/money";
import { createCustomerPayment } from "@/server/customerPayments";
import type { SerializedCustomer } from "@/types";

function todayDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function RecordPaymentForm({
  customers,
}: {
  customers: SerializedCustomer[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCustomer = searchParams.get("customer_id") ?? "";
  const [customerId, setCustomerId] = useState(initialCustomer);
  const [paymentDate, setPaymentDate] = useState(todayDate());
  const [amount, setAmount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [receiptImageUrl, setReceiptImageUrl] = useState("");
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fromQuery = searchParams.get("customer_id") ?? "";
    if (fromQuery && fromQuery !== customerId) setCustomerId(fromQuery);
  }, [searchParams, customerId]);

  function handleCustomerChange(value: string) {
    setCustomerId(value);
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("customer_id", value);
    else params.delete("customer_id");
    router.replace(
      `/payments/new${params.size ? `?${params.toString()}` : ""}`,
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customerId) {
      toast.error("Select a customer");
      return;
    }
    if (!paymentDate) {
      toast.error("Payment date is required");
      return;
    }
    const numericAmount = fromDecimalString(amount || "0");
    if (numericAmount <= 0) {
      toast.error("Amount must be greater than zero");
      return;
    }
    const customer = customers.find((c) => c.id === customerId);
    setLoading(true);
    try {
      const result = await createCustomerPayment({
        customerId,
        customerName: customer?.name ?? "",
        paymentDate,
        amount: numericAmount,
        referenceNo,
        receiptImageUrl,
        remarks,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Payment saved");
      setAmount("");
      setReferenceNo("");
      setReceiptImageUrl("");
      setRemarks("");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <Label className="text-xs">
              Customer <span className="text-red-500">*</span>
            </Label>
            <select
              value={customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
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
          <div className="md:col-span-3">
            <Label className="text-xs">
              Payment Date <span className="text-red-500">*</span>
            </Label>
            <Input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>
          <div className="md:col-span-4">
            <Label className="text-xs">
              Amount (₱) <span className="text-red-500">*</span>
            </Label>
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>
          <div className="md:col-span-4">
            <Label className="text-xs">Reference No.</Label>
            <Input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="OR # / Check # / etc."
            />
          </div>
          <div className="md:col-span-4">
            <Label className="text-xs">Receipt Image URL</Label>
            <Input
              type="url"
              value={receiptImageUrl}
              onChange={(e) => setReceiptImageUrl(e.target.value)}
              placeholder="https://"
            />
            <p className="mt-1 text-xs text-slate-500">
              Paste a link to the receipt image (JPG/PNG/WEBP).
            </p>
          </div>
          <div className="md:col-span-4">
            <Label className="text-xs">Payment Remarks</Label>
            <Input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="submit"
            disabled={loading}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <HandCoins className="h-4 w-4" />
            )}
            Save Payment
          </Button>
        </div>
      </form>
    </div>
  );
}
