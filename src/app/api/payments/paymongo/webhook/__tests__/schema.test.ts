/**
 * Validates the Zod schema gating PayMongo's inbound webhook payloads.
 *
 * Mirrors the test pattern used by the sibling /api/payments/paymongo route:
 * the schema is the only thing keeping an attacker (or a malformed PayMongo
 * payload) from planting arbitrary data into our Payment / Order records,
 * so we exercise it exhaustively rather than going through the full Next.js
 * runtime.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";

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

const validEvent = {
  data: {
    id: "evt_abc",
    type: "event",
    attributes: {
      type: "link.payment.paid",
      livemode: false,
      data: {
        id: "link_xyz",
        type: "link",
        attributes: {
          status: "paid",
          amount: 50000,
        },
      },
    },
  },
};

describe("paymongo webhook event schema", () => {
  it("accepts a well-formed link.payment.paid event", () => {
    expect(webhookEventSchema.safeParse(validEvent).success).toBe(true);
  });

  it("rejects payloads missing the envelope `data`", () => {
    expect(webhookEventSchema.safeParse({}).success).toBe(false);
  });

  it("rejects events with an empty event id (cannot be used for idempotency)", () => {
    const result = webhookEventSchema.safeParse({
      ...validEvent,
      data: { ...validEvent.data, id: "" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects events whose outer type is not 'event'", () => {
    const result = webhookEventSchema.safeParse({
      ...validEvent,
      data: { ...validEvent.data, type: "payment" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects events with an empty inner event type", () => {
    const result = webhookEventSchema.safeParse({
      ...validEvent,
      data: {
        ...validEvent.data,
        attributes: { ...validEvent.data.attributes, type: "" },
      },
    });
    expect(result.success).toBe(false);
  });

  it("rejects events with an empty resource id (cannot match a Payment row)", () => {
    const result = webhookEventSchema.safeParse({
      ...validEvent,
      data: {
        ...validEvent.data,
        attributes: {
          ...validEvent.data.attributes,
          data: { ...validEvent.data.attributes.data, id: "" },
        },
      },
    });
    expect(result.success).toBe(false);
  });

  it("ignores unrelated keys on attributes / inner attributes (passthrough)", () => {
    const result = webhookEventSchema.safeParse({
      data: {
        id: "evt_abc",
        type: "event",
        attributes: {
          type: "link.payment.paid",
          livemode: false,
          previousAttributes: { foo: "bar" },
          data: {
            id: "link_xyz",
            type: "link",
            attributes: {
              status: "paid",
              attribute_we_dont_care_about: "ok",
            },
          },
        },
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects non-string event types", () => {
    const result = webhookEventSchema.safeParse({
      ...validEvent,
      data: {
        ...validEvent.data,
        attributes: { ...validEvent.data.attributes, type: 123 },
      },
    });
    expect(result.success).toBe(false);
  });
});
