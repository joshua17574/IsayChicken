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

// Strictly validate the shape we rely on from PayMongo's `POST /v1/links`.
// We only consume `id`, `type`, and `attributes.checkout_url`, so a partial
// schema is sufficient. The rest of the payload is intentionally ignored.
const paymongoLinkResponseSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    attributes: z
      .object({
        checkout_url: z.string().url().optional(),
      })
      .passthrough(),
  }),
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

  const amountInCentavos = asMoney(order.total);
  const secret = process.env.PAYMONGO_SECRET_KEY;
  let providerPaymentId = `mock_${order._id}_${Date.now()}`;
  let checkoutUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/dashboard?payment=mock-paymongo&order=${order._id}`;
  let metadata: Record<string, unknown> = { sandbox: !secret };

  if (secret) {
    const response = await fetch("https://api.paymongo.com/v1/links", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${secret}:`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: {
          attributes: {
            amount: amountInCentavos,
            description: `Order ${order.orderNumber}`,
            remarks: String(order._id),
          },
        },
      }),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "PayMongo checkout failed" }, { status: 502 });
    }
    const rawPayload = await response.json().catch(() => null);
    const validated = paymongoLinkResponseSchema.safeParse(rawPayload);
    if (!validated.success) {
      return NextResponse.json(
        { error: "PayMongo returned an unexpected response" },
        { status: 502 },
      );
    }
    const link = validated.data.data;
    providerPaymentId = link.id;
    checkoutUrl = link.attributes.checkout_url ?? checkoutUrl;
    metadata = { paymongoType: link.type };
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
