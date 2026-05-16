import { formatCurrency } from "@/lib/utils";

export function PurchaseSummary({
  filteredBatches,
  totalItems,
  grandTotal,
}: {
  filteredBatches: number;
  totalItems: number;
  grandTotal: number;
}) {
  const numberFormatter = new Intl.NumberFormat("en-PH");
  const cards: { label: string; value: string }[] = [
    {
      label: "Filtered Batches",
      value: numberFormatter.format(filteredBatches),
    },
    {
      label: "Total Items",
      value: numberFormatter.format(totalItems),
    },
    {
      label: "Grand Total Amount",
      value: formatCurrency(grandTotal),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="text-xs uppercase tracking-wide text-slate-500">
            {card.label}
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {card.value}
          </div>
        </div>
      ))}
    </div>
  );
}
