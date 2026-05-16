import { formatCurrency } from "@/lib/utils";

const numberFormatter = new Intl.NumberFormat("en-PH");
const decimalFormatter = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function DeliverySummary({
  filteredDeliveries,
  totalBags,
  totalKilos,
  totalPieces,
  totalAmount,
}: {
  filteredDeliveries: number;
  totalBags: number;
  totalKilos: number;
  totalPieces: number;
  totalAmount: number;
}) {
  const cards: { label: string; value: string }[] = [
    {
      label: "Filtered Deliveries",
      value: numberFormatter.format(filteredDeliveries),
    },
    { label: "Total Bags", value: numberFormatter.format(totalBags) },
    { label: "Total Kilos", value: decimalFormatter.format(totalKilos) },
    { label: "Total Pieces", value: numberFormatter.format(totalPieces) },
    { label: "Total Amount", value: formatCurrency(totalAmount) },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5 no-print">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="text-xs uppercase tracking-wide text-slate-500">
            {card.label}
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900">
            {card.value}
          </div>
        </div>
      ))}
    </div>
  );
}
