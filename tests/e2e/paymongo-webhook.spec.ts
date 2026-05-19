import { test, expect } from "@playwright/test";
import crypto from "node:crypto";

/**
 * End-to-end coverage for `POST /api/payments/paymongo/webhook`. We hit the
 * route directly (no UI) because PayMongo's real signed payloads do the same
 * — the endpoint must work in isolation, with no Next.js auth cookie.
 *
 * The signing secret used here is wired into the test webserver via
 * `playwright.config.ts -> webServer.env.PAYMONGO_WEBHOOK_SECRET`.
 */
const WEBHOOK_SECRET =
  process.env.PAYMONGO_WEBHOOK_SECRET ??
  "whsec_e2e_test_do_not_use_in_production";

const WEBHOOK_PATH = "/api/payments/paymongo/webhook";

function signPaymongoPayload(
  rawBody: string,
  secret: string = WEBHOOK_SECRET,
  timestamp: number = Math.floor(Date.now() / 1000),
) {
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return {
    timestamp,
    header: `t=${timestamp},te=${sig},li=${sig}`,
  };
}

function buildLinkPaymentPaidEvent(linkId: string, eventId: string) {
  return {
    data: {
      id: eventId,
      type: "event",
      attributes: {
        type: "link.payment.paid",
        livemode: false,
        data: {
          id: linkId,
          type: "link",
          attributes: {
            status: "paid",
            amount: 50000,
            currency: "PHP",
          },
        },
      },
    },
  };
}

test.describe("PayMongo webhook (signed test payloads)", () => {
  test("rejects requests with no Paymongo-Signature header", async ({
    request,
  }) => {
    const response = await request.post(WEBHOOK_PATH, {
      data: buildLinkPaymentPaidEvent("link_evt_missing_header", "evt_missing"),
    });
    expect(response.status()).toBe(401);
  });

  test("rejects requests whose signature was computed with the wrong secret", async ({
    request,
  }) => {
    const event = buildLinkPaymentPaidEvent("link_wrong", "evt_wrong");
    const rawBody = JSON.stringify(event);
    const { header } = signPaymongoPayload(rawBody, "another-secret-entirely");

    const response = await request.post(WEBHOOK_PATH, {
      data: rawBody,
      headers: {
        "content-type": "application/json",
        "paymongo-signature": header,
      },
    });
    expect(response.status()).toBe(401);
  });

  test("rejects payloads whose timestamp is far outside the tolerance window", async ({
    request,
  }) => {
    const event = buildLinkPaymentPaidEvent("link_replay", "evt_replay");
    const rawBody = JSON.stringify(event);
    // Two hours ago — well past the 5-minute tolerance.
    const oldTimestamp = Math.floor(Date.now() / 1000) - 7200;
    const { header } = signPaymongoPayload(rawBody, WEBHOOK_SECRET, oldTimestamp);

    const response = await request.post(WEBHOOK_PATH, {
      data: rawBody,
      headers: {
        "content-type": "application/json",
        "paymongo-signature": header,
      },
    });
    expect(response.status()).toBe(401);
  });

  test("rejects body tampering even when the header is otherwise valid", async ({
    request,
  }) => {
    const event = buildLinkPaymentPaidEvent("link_tamper", "evt_tamper");
    const rawBody = JSON.stringify(event);
    const { header } = signPaymongoPayload(rawBody);

    const response = await request.post(WEBHOOK_PATH, {
      // Tamper with the body AFTER signing — the HMAC must no longer match.
      data: rawBody.replace("link_tamper", "link_tampered"),
      headers: {
        "content-type": "application/json",
        "paymongo-signature": header,
      },
    });
    expect(response.status()).toBe(401);
  });

  test("accepts a well-signed link.payment.paid event (handled=false when no matching Payment exists)", async ({
    request,
  }) => {
    const event = buildLinkPaymentPaidEvent(
      `link_e2e_${crypto.randomUUID()}`,
      `evt_e2e_${crypto.randomUUID()}`,
    );
    const rawBody = JSON.stringify(event);
    const { header } = signPaymongoPayload(rawBody);

    const response = await request.post(WEBHOOK_PATH, {
      data: rawBody,
      headers: {
        "content-type": "application/json",
        "paymongo-signature": header,
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    // No Payment row was set up for this link id, so the webhook acknowledges
    // the event but reports it as unhandled (and writes an audit entry).
    expect(body).toMatchObject({ received: true, handled: false });
  });

  test("rejects a well-signed payload that fails Zod validation (400, not 500)", async ({
    request,
  }) => {
    const malformed = {
      data: {
        // Missing the required event id, outer type, and attributes — but the
        // signature itself will still verify against the body bytes.
        attributes: { type: "link.payment.paid" },
      },
    };
    const rawBody = JSON.stringify(malformed);
    const { header } = signPaymongoPayload(rawBody);

    const response = await request.post(WEBHOOK_PATH, {
      data: rawBody,
      headers: {
        "content-type": "application/json",
        "paymongo-signature": header,
      },
    });
    expect(response.status()).toBe(400);
  });
});
