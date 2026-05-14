import { formatCurrency, formatDate } from "@/lib/utils";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import type { SerializedOrder, SerializedSettings } from "@/types";

export function Receipt({
  order,
  settings,
}: {
  order: SerializedOrder;
  settings: SerializedSettings;
}) {
  return (
    <div className="receipt mx-auto w-full max-w-[320px] rounded-lg border bg-white p-5 font-mono text-xs text-slate-900 shadow-sm">
      <div className="text-center">
        <p className="text-base font-bold uppercase tracking-wide">
          {settings.businessName}
        </p>
        <p className="text-[10px] leading-tight">{settings.address}</p>
        <p className="text-[10px] leading-tight">Tel: {settings.phone}</p>
      </div>
      <div className="my-3 border-t border-dashed" />
      <div className="space-y-0.5">
        <Row label="Order #" value={order.orderNumber} />
        <Row label="Date" value={formatDate(order.createdAt)} />
        {order.cashierName && (
          <Row label="Cashier" value={order.cashierName} />
        )}
        <Row label="Type" value={ORDER_TYPE_LABELS[order.orderType]} />
        {order.tableNumber && (
          <Row label="Table" value={order.tableNumber} />
        )}
        {order.customerName && (
          <Row label="Customer" value={order.customerName} />
        )}
      </div>
      <div className="my-3 border-t border-dashed" />
      <div className="space-y-1">
        {order.items.map((item, i) => (
          <div key={i} className="flex flex-col">
            <div className="flex justify-between">
              <span className="font-semibold">{item.name}</span>
              <span>{formatCurrency(item.subtotal)}</span>
            </div>
            <div className="text-[10px] text-slate-600">
              {item.quantity} x {formatCurrency(item.price)}
              {item.discount > 0
                ? ` (-${formatCurrency(item.discount)})`
                : ""}
              {item.note ? ` • ${item.note}` : ""}
            </div>
          </div>
        ))}
      </div>
      <div className="my-3 border-t border-dashed" />
      <div className="space-y-0.5">
        <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
        {order.discount > 0 && (
          <Row label="Discount" value={`-${formatCurrency(order.discount)}`} />
        )}
        <Row
          label={`Tax (${order.taxPercent}%)`}
          value={formatCurrency(order.tax)}
        />
        <div className="flex justify-between text-sm font-bold">
          <span>TOTAL</span>
          <span>{formatCurrency(order.total)}</span>
        </div>
      </div>
      <div className="my-3 border-t border-dashed" />
      {order.paymentMethod && (
        <div className="space-y-0.5">
          <Row
            label="Payment"
            value={PAYMENT_METHOD_LABELS[order.paymentMethod]}
          />
          {order.paymentMethod === "split" && order.splitPayments
            ? order.splitPayments.map((sp, i) => (
                <Row
                  key={i}
                  label={`  ${PAYMENT_METHOD_LABELS[sp.method]}`}
                  value={formatCurrency(sp.amount)}
                />
              ))
            : null}
          {order.amountReceived ? (
            <Row
              label={order.paymentMethod === "cash" ? "Cash received" : "Received"}
              value={formatCurrency(order.amountReceived)}
            />
          ) : null}
          {order.change ? (
            <Row label="Change" value={formatCurrency(order.change)} />
          ) : null}
        </div>
      )}
      <div className="my-3 border-t border-dashed" />
      <p className="text-center text-[11px] font-semibold uppercase">
        {settings.receiptFooter}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
