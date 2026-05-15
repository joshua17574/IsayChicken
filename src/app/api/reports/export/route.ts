import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import Order from "@/models/Order";
import {
  ORDER_TYPE_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { endOfDay, startOfDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const HEADERS = [
  "Order #",
  "Date",
  "Customer",
  "Type",
  "Status",
  "Payment",
  "Cashier",
  "Items",
  "Subtotal",
  "Discount",
  "Tax",
  "Total",
];

export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (me.role !== "admin" && me.role !== "manager") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = req.nextUrl;
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const from = fromParam ? new Date(fromParam) : startOfDay();
  const to = toParam ? new Date(toParam) : endOfDay();

  await dbConnect();

  // Stream rows directly from a Mongo cursor so memory is bounded even for 1M+ orders.
  const cursor = Order.find({ createdAt: { $gte: from, $lte: to } })
    .sort({ createdAt: -1 })
    .lean()
    .cursor();

  const encoder = new TextEncoder();
  let cancelled = false;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(HEADERS.map(csvEscape).join(",") + "\n"));
        for await (const o of cursor) {
          if (cancelled) break;
          const itemsSummary = (o.items ?? [])
            .map((it: { quantity: number; name: string }) => `${it.quantity}x ${it.name}`)
            .join("; ");
          const line = [
            o.orderNumber,
            new Date(o.createdAt).toISOString(),
            o.customerName || "Walk-in",
            ORDER_TYPE_LABELS[o.orderType as keyof typeof ORDER_TYPE_LABELS] ?? o.orderType,
            ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ?? o.status,
            o.paymentMethod
              ? PAYMENT_METHOD_LABELS[o.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] ?? o.paymentMethod
              : "Unpaid",
            o.cashierName || "",
            itemsSummary,
            (o.subtotal ?? 0).toFixed(2),
            (o.discount ?? 0).toFixed(2),
            (o.tax ?? 0).toFixed(2),
            (o.total ?? 0).toFixed(2),
          ]
            .map(csvEscape)
            .join(",");
          controller.enqueue(encoder.encode(line + "\n"));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      } finally {
        try {
          await cursor.close();
        } catch {
          // ignore
        }
      }
    },
    cancel() {
      cancelled = true;
      cursor.close().catch(() => undefined);
    },
  });

  const fromKey = from.toISOString().slice(0, 10);
  const toKey = to.toISOString().slice(0, 10);
  const filename = `isay-orders-${fromKey}_to_${toKey}.csv`;
  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
