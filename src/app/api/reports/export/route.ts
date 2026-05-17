import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { toDecimalString } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import Order from "@/models/Order";
import {
  ORDER_TYPE_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { endOfDay, startOfDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

const MAX_EXPORT_DAYS = 366;
const MAX_EXPORT_ROWS = 10000;
const FORMULA_PREFIX = /^[=+\-@]/;

function parseDateParam(value: string | null, fallback: Date, boundary: "start" | "end") {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return boundary === "start" ? startOfDay(date) : endOfDay(date);
}

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  const str = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function pdfText(value: unknown): string {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function moneyCell(value: unknown) {
  return typeof value === "number" ? toDecimalString(value) : "0.00";
}

function createPdf(lines: string[]) {
  const text = lines.slice(0, 55).map((line) => `(${pdfText(line)}) Tj T*`).join("\n");
  const stream = `BT\n/F1 10 Tf\n13 TL\n40 760 Td\n${text}\nET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body));
    body += obj;
  }
  const xrefAt = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return body;
}

export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (me.role !== "admin" && me.role !== "manager") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = req.nextUrl;
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");
  const format = searchParams.get("format") === "pdf" ? "pdf" : "csv";
  const from = parseDateParam(fromParam, startOfDay(), "start");
  const to = parseDateParam(toParam, endOfDay(), "end");
  if (!from || !to || from > to) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }
  const days = Math.ceil((to.getTime() - from.getTime()) / 86_400_000);
  if (days > MAX_EXPORT_DAYS) {
    return NextResponse.json(
      { error: `Date range must be ${MAX_EXPORT_DAYS} days or less` },
      { status: 400 },
    );
  }

  const branchId = await getActiveBranchId();
  await dbConnect();
  const orders = await Order.find({
    branchId,
    createdAt: { $gte: from, $lte: to },
  })
    .select(
      "orderNumber createdAt customerName orderType status paymentMethod cashierName items subtotal discount tax total",
    )
    .sort({ createdAt: -1 })
    .limit(MAX_EXPORT_ROWS + 1)
    .lean();
  const truncated = orders.length > MAX_EXPORT_ROWS;
  const exportOrders = truncated ? orders.slice(0, MAX_EXPORT_ROWS) : orders;

  const headers = [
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
  const lines: string[] = [headers.map(csvEscape).join(",")];
  for (const o of exportOrders) {
    const itemsSummary = (o.items ?? [])
      .map((it) => `${it.quantity}x ${it.name}`)
      .join("; ");
    lines.push(
      [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        o.customerName || "Walk-in",
        ORDER_TYPE_LABELS[o.orderType] ?? o.orderType,
        ORDER_STATUS_LABELS[o.status] ?? o.status,
        o.paymentMethod
          ? PAYMENT_METHOD_LABELS[o.paymentMethod] ?? o.paymentMethod
          : "Unpaid",
        o.cashierName || "",
        itemsSummary,
        moneyCell(o.subtotal),
        moneyCell(o.discount),
        moneyCell(o.tax),
        moneyCell(o.total),
      ]
        .map(csvEscape)
        .join(","),
    );
  }

  const fromKey = from.toISOString().slice(0, 10);
  const toKey = to.toISOString().slice(0, 10);
  if (format === "pdf") {
    const pdfLines = [
      "Isay Fried Chicken POS Sales Report",
      `Date range: ${fromKey} to ${toKey}`,
      `Branch: ${branchId}`,
      `Rows: ${exportOrders.length}${truncated ? " (truncated)" : ""}`,
      "",
      ...lines.map((line) => line.split(",").join(" | ")),
    ];
    const filename = `isay-orders-${fromKey}_to_${toKey}.pdf`;
    return new NextResponse(createPdf(pdfLines), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Export-Truncated": truncated ? "true" : "false",
      },
    });
  }

  const csv = lines.join("\n");
  const filename = `isay-orders-${fromKey}_to_${toKey}.csv`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Export-Truncated": truncated ? "true" : "false",
    },
  });
}
