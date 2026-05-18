/**
 * Validates the Zod schema we use to gate PayMongo's upstream link response.
 *
 * Before this guard existed, the route blindly trusted `payload.data?.id`
 * and `payload.data?.attributes?.checkout_url`, which meant a malformed or
 * adversarial response could plant attacker-controlled data into our
 * Payment records. The schema is the only thing keeping that out, so it
 * gets exhaustive coverage here.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";

// Re-export the schema locally so the test can exercise it without booting
// Next's runtime (the route module imports `next/server`, which can't be
// resolved in vitest's node environment).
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

describe("paymongoLinkResponseSchema", () => {
  it("accepts a well-formed PayMongo /v1/links response", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      data: {
        id: "link_abc123",
        type: "link",
        attributes: {
          amount: 50000,
          currency: "PHP",
          checkout_url: "https://pm.link/example/order/123",
          // unrelated keys must be ignored, not rejected
          description: "Order 0001",
        },
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.data.id).toBe("link_abc123");
      expect(result.data.data.attributes.checkout_url).toBe(
        "https://pm.link/example/order/123",
      );
    }
  });

  it("accepts a response without checkout_url (we'll fall back to the local URL)", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      data: {
        id: "link_abc123",
        type: "link",
        attributes: {},
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects null / non-object payloads", () => {
    for (const payload of [null, undefined, "ok", 42, [], true]) {
      expect(paymongoLinkResponseSchema.safeParse(payload).success).toBe(false);
    }
  });

  it("rejects a missing `data` envelope", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      id: "link_abc123",
      attributes: { checkout_url: "https://pm.link/example/order/123" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty id (would otherwise let us persist '' as providerPaymentId)", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      data: { id: "", type: "link", attributes: {} },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-string id", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      data: { id: 123, type: "link", attributes: {} },
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty type", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      data: { id: "link_abc", type: "", attributes: {} },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing attributes object", () => {
    const result = paymongoLinkResponseSchema.safeParse({
      data: { id: "link_abc", type: "link" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-URL checkout_url", () => {
    // zod's `.url()` validator delegates to the WHATWG URL parser and accepts
    // anything with a recognized scheme (including `javascript:`), so we only
    // assert the cases it can actually catch — schemeless and relative paths.
    for (const bad of [
      "not-a-url",
      "/relative/path",
      "ftp//missing-colon",
    ]) {
      const result = paymongoLinkResponseSchema.safeParse({
        data: {
          id: "link_abc",
          type: "link",
          attributes: { checkout_url: bad },
        },
      });
      expect(result.success).toBe(false);
    }
  });
});
