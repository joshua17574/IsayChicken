import { NextResponse } from "next/server";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { dbConnect } from "@/lib/mongodb";
import { verifyPaymongoSignature } from "@/lib/paymongo-webhook";
import Order from "@/models/Order";
import Payment, {
  type PaymentProviderStatus,
} from "@/models/Payment";
import type { PaymentStatus } from "@/lib/constants";

// Webhook handlers must read the raw request body verbatim (Node runtime) to
// compute an HMAC that matches PayMongo's. Edge runtime / NextResponse.json()
// re-serialization would silently break signature verification.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The schema mirrors `paymongoLinkResponseSchema` in the sibling route: we
// strictly validate only the keys we depend on and let the rest of the
// payload pass through untouched.
const webhookEventSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    type: z.literal("event"),
    attributes: z
      .object({
        type: z.string().min(1),
        livemode: z.boolean().optional(),
        data: z
          .object({
            id: z.string().min(1),
            type: z.string().min(1),
            attributes: z
              .object({
                status: z.string().optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough(),
      })
      .passthrough(),
  }),
});

type WebhookEvent = z.infer<typeof webhookEventSchema>;

// Map PayMongo event types onto the (PaymentProviderStatus, PaymentStatus)
// pair we want to persist. Anything not in this table is acknowledged with a
// 200 but otherwise ignored — that's what PayMongo wants from its consumers
// for forward compatibility (new event types must not retry forever).
const EVENT_STATUS_MAP: Record<
  string,
  {
    providerStatus: PaymentProviderStatus;
    orderPaymentStatus: PaymentStatus | null;
  }
> = {
  "link.payment.paid": { providerStatus: "paid", orderPaymentStatus: "paid" },
  "payment.paid": { providerStatus: "paid", orderPaymentStatus: "paid" },
  "payment.failed": { providerStatus: "failed", orderPaymentStatus: null },
  "checkout_session.payment.paid": {
    providerStatus: "paid",
    orderPaymentStatus: "paid",
  },
  "payment.refunded": {
    providerStatus: "refunded",
    orderPaymentStatus: "refunded",
  },
  "payment.refunded.updated": {
    providerStatus: "refunded",
    orderPaymentStatus: "refunded",
  },
};

function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

function extractProviderPaymentId(event: WebhookEvent): string | null {
  // PayMongo's link.payment.paid event nests the Link resource under
  // attributes.data; for plain payment.* events it nests the Payment.
  // Either way, the inner `data.id` is what we previously stored in
  // Payment.providerPaymentId.
  return event.data.attributes.data?.id ?? null;
}

export async function POST(request: Request) {
  const secret = process.env.PAYMONGO_WEBHOOK_SECRET;
  if (!secret) {
    // Fail closed: a missing secret means we cannot verify anything, so
    // refuse the request entirely rather than silently trusting it.
    return jsonError(503, "PayMongo webhook is not configured");
  }

  const rawBody = await request.text();

  const verification = verifyPaymongoSignature({
    rawBody,
    signatureHeader:
      request.headers.get("paymongo-signature") ??
      request.headers.get("Paymongo-Signature"),
    secret,
  });
  if (!verification.ok) {
    return jsonError(401, "Invalid PayMongo signature");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return jsonError(400, "Invalid JSON payload");
  }

  const parsed = webhookEventSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return jsonError(400, "Invalid PayMongo webhook payload");
  }

  const event = parsed.data;
  const eventType = event.data.attributes.type;
  const providerPaymentId = extractProviderPaymentId(event);
  const mapping = EVENT_STATUS_MAP[eventType];

  await dbConnect();

  // Always record an audit entry — even for unhandled event types — so we
  // have visibility into which events PayMongo is dispatching to us.
  const auditBase = {
    action: "payment.webhook_received" as const,
    entity: "payment",
    entityId: providerPaymentId,
    metadata: {
      eventId: event.data.id,
      eventType,
      livemode: event.data.attributes.livemode ?? null,
    },
  };

  if (!mapping || !providerPaymentId) {
    await logAudit({
      ...auditBase,
      after: { handled: false },
    });
    // Acknowledge with 200 so PayMongo doesn't retry forever on events we
    // chose not to act on. The audit log captures what we saw.
    return NextResponse.json({ received: true, handled: false });
  }

  const payment = await Payment.findOne({ providerPaymentId });
  if (!payment) {
    await logAudit({
      ...auditBase,
      after: { handled: false, reason: "payment-not-found" },
    });
    // No matching Payment row — this can happen if the event arrives before
    // our `POST /api/payments/paymongo` create call finishes, or for events
    // that target a different integration entirely. Acknowledge so PayMongo
    // does not retry indefinitely; the audit log will surface this in ops
    // review.
    return NextResponse.json({ received: true, handled: false });
  }

  const previousProviderStatus = payment.providerStatus;
  let providerStatusChanged = false;
  if (payment.providerStatus !== mapping.providerStatus) {
    payment.providerStatus = mapping.providerStatus;
    providerStatusChanged = true;
  }
  // Stamp the event id into Payment.metadata so a replay (same event.id) is
  // a no-op even if we ever loosen the providerStatus equality check.
  const previousMetadata = (payment.metadata ?? {}) as Record<string, unknown>;
  const seenEvents = Array.isArray(previousMetadata.webhookEventIds)
    ? (previousMetadata.webhookEventIds as string[])
    : [];
  if (!seenEvents.includes(event.data.id)) {
    payment.metadata = {
      ...previousMetadata,
      webhookEventIds: [...seenEvents, event.data.id].slice(-20),
      lastWebhookEventType: eventType,
      lastWebhookAt: new Date().toISOString(),
    };
  }
  if (providerStatusChanged || !seenEvents.includes(event.data.id)) {
    await payment.save();
  }

  let orderPaymentStatusChanged = false;
  let previousOrderPaymentStatus: PaymentStatus | null = null;
  if (mapping.orderPaymentStatus) {
    const order = await Order.findById(payment.orderId);
    if (order && order.paymentStatus !== mapping.orderPaymentStatus) {
      previousOrderPaymentStatus = order.paymentStatus;
      order.paymentStatus = mapping.orderPaymentStatus;
      await order.save();
      orderPaymentStatusChanged = true;
    }
  }

  await logAudit({
    ...auditBase,
    before: {
      providerStatus: previousProviderStatus,
      orderPaymentStatus: previousOrderPaymentStatus,
    },
    after: {
      handled: true,
      providerStatus: payment.providerStatus,
      orderPaymentStatus: orderPaymentStatusChanged
        ? mapping.orderPaymentStatus
        : null,
      paymentId: String(payment._id),
      orderId: String(payment.orderId),
    },
  });

  return NextResponse.json({
    received: true,
    handled: true,
    providerStatus: payment.providerStatus,
    orderPaymentStatusUpdated: orderPaymentStatusChanged,
  });
}
