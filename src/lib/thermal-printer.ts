import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { SerializedOrder, SerializedSettings } from "@/types";

type SerialPort = {
  open(options: { baudRate: number }): Promise<void>;
  writable: WritableStream<Uint8Array> | null;
  close(): Promise<void>;
};

type NavigatorWithSerial = Navigator & {
  serial?: {
    requestPort(): Promise<SerialPort>;
  };
};

const LINE_WIDTH = 32;

function center(text: string) {
  const trimmed = text.slice(0, LINE_WIDTH);
  const left = Math.max(0, Math.floor((LINE_WIDTH - trimmed.length) / 2));
  return `${" ".repeat(left)}${trimmed}`;
}

function row(label: string, value: string) {
  const cleanLabel = label.slice(0, LINE_WIDTH - 4);
  const cleanValue = value.slice(0, LINE_WIDTH - cleanLabel.length - 1);
  return `${cleanLabel}${" ".repeat(Math.max(1, LINE_WIDTH - cleanLabel.length - cleanValue.length))}${cleanValue}`;
}

function divider(char = "-") {
  return char.repeat(LINE_WIDTH);
}

export function buildThermalReceipt(
  order: SerializedOrder,
  settings: SerializedSettings,
) {
  const lines = [
    center(settings.businessName.toUpperCase()),
    center(settings.address),
    center(`Tel: ${settings.phone}`),
    divider(),
    row("Order #", order.orderNumber),
    row("Date", formatDate(order.createdAt)),
    ...(order.cashierName ? [row("Cashier", order.cashierName)] : []),
    row("Type", ORDER_TYPE_LABELS[order.orderType]),
    ...(order.tableNumber ? [row("Table", order.tableNumber)] : []),
    ...(order.customerName ? [row("Customer", order.customerName)] : []),
    divider(),
    ...order.items.flatMap((item) => [
      row(item.name, formatCurrency(item.subtotal)),
      `  ${item.quantity} x ${formatCurrency(item.price)}${
        item.discount > 0 ? ` -${formatCurrency(item.discount)}` : ""
      }`.slice(0, LINE_WIDTH),
      ...(item.note ? [`  ${item.note}`.slice(0, LINE_WIDTH)] : []),
    ]),
    divider(),
    row("Subtotal", formatCurrency(order.subtotal)),
    ...(order.discount > 0
      ? [row("Discount", `-${formatCurrency(order.discount)}`)]
      : []),
    row(`Tax (${order.taxPercent}%)`, formatCurrency(order.tax)),
    row("TOTAL", formatCurrency(order.total)),
    divider(),
    ...(order.paymentMethod
      ? [row("Payment", PAYMENT_METHOD_LABELS[order.paymentMethod])]
      : []),
    ...(order.amountReceived
      ? [row("Received", formatCurrency(order.amountReceived))]
      : []),
    ...(order.change ? [row("Change", formatCurrency(order.change))] : []),
    divider(),
    center(settings.receiptFooter),
    "",
    "",
    "",
  ];
  return `${lines.join("\n")}\n`;
}

export async function printThermalReceipt(
  order: SerializedOrder,
  settings: SerializedSettings,
) {
  const serial = (navigator as NavigatorWithSerial).serial;
  if (!serial) throw new Error("Web Serial is not available in this browser");

  const port = await serial.requestPort();
  await port.open({ baudRate: 9600 });
  const writer = port.writable?.getWriter();
  if (!writer) {
    await port.close();
    throw new Error("Selected printer is not writable");
  }

  try {
    const encoder = new TextEncoder();
    await writer.write(new Uint8Array([0x1b, 0x40]));
    await writer.write(encoder.encode(buildThermalReceipt(order, settings)));
    await writer.write(new Uint8Array([0x1d, 0x56, 0x41, 0x10]));
  } finally {
    writer.releaseLock();
    await port.close();
  }
}
