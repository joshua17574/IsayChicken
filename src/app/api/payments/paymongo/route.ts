import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { asMoney } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import Order from "@/models/Order";
import Payment from "@/models/Payment";

const schema = z.object({
  orderId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid order"),
  method: z.enum(["gcash", "card"]).default("gcash"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !["admin", "manager", "cashier"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await checkRateLimit({ key: rateLimitKey("paymongo-payment", user.id), limit: 20, windowMs: 60_000 });
  if (!limited.allowed) {
    return NextResponse.json({ error: "Too many payment attempts" }, { status: 429 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment payload" }, { status: 400 });
  }

  await dbConnect();
  const order = await Order.findById(parsed.data.orderId);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  // Idempotency: if a PayMongo checkout was already created for this order
  // and is still pending, reuse it instead of generating a second link. The
  // optional `Idempotency-Key` request header is honored both for our reuse
  // lookup and forwarded to PayMongo so retried requests don't create
  // duplicate Links on their side either.
  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim() || null;
  const existing = await Payment.findOne({
    orderId: order._id,
    provider: "paymongo",
    providerStatus: "pending",
  })
    .sort({ createdAt: -1 })
    .lean();
  if (existing && existing.checkoutUrl) {
    return NextResponse.json({
      paymentId: String(existing._id),
      checkoutUrl: existing.checkoutUrl,
      idempotent: true,
    });
  }

  const amountInCentavos = asMoney(order.total);
  const secret = process.env.PAYMONGO_SECRET_KEY;
  let providerPaymentId = `mock_${order._id}_${Date.now()}`;
  let checkoutUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/orders/${order._id}?payment=mock-paymongo`;
  let metadata: Record<string, unknown> = { sandbox: !secret };

  if (secret) {
    const headers: Record<string, string> = {
      Authorization: `Basic ${Buffer.from(`${secret}:`).toString("base64")}`,
      "Content-Type": "application/json",
    };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    const response = await fetch("https://api.paymongo.com/v1/links", {
      method: "POST",
      headers,
      body: JSON.stringify({
        data: {
          attributes: {
            amount: amountInCentavos,
            description: `Isay Fried Chicken order ${order.orderNumber}`,
            remarks: String(order._id),
          },
        },
      }),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "PayMongo checkout failed" }, { status: 502 });
    }
    const payload = await response.json();
    providerPaymentId = payload.data?.id ?? providerPaymentId;
    checkoutUrl = payload.data?.attributes?.checkout_url ?? checkoutUrl;
    metadata = { paymongoType: payload.data?.type ?? "link" };
  }

  const payment = await Payment.create({
    orderId: order._id,
    method: parsed.data.method,
    amount: order.total,
    reference: providerPaymentId,
    provider: "paymongo",
    providerStatus: "pending",
    providerPaymentId,
    checkoutUrl,
    branchId: order.branchId ?? "main",
    metadata,
  });

  await logAudit({
    action: "order.payment_update",
    actor: user,
    entity: "payment",
    entityId: String(payment._id),
    after: {
      provider: payment.provider,
      providerStatus: payment.providerStatus,
      orderId: String(order._id),
      amount: payment.amount,
    },
  });

  return NextResponse.json({ paymentId: String(payment._id), checkoutUrl });
}
