import { expect, test } from "@playwright/test";

import { signInAs } from "./helpers/auth";
import {
  connectTestDb,
  deleteOrdersByClientId,
  deleteProductByName,
  ensureProduct,
} from "./helpers/db";

/**
 * Idempotent `createOrder`: when the client retries with the same
 * `clientOrderId`, the server must return the original order rather than
 * creating a duplicate. This guarantee is what protects against
 * double-submits caused by network blips or impatient cashiers.
 *
 * Strategy: place a real order through the POS UI, capture the
 * createOrder server-action HTTP request, then replay the exact request
 * bytes via `request.post` and assert the DB still has exactly one row
 * for that clientOrderId.
 */

const PRODUCT_NAME = "E2E Idempotent Product";

test.beforeAll(async () => {
  await connectTestDb();
});

test("replaying createOrder with the same clientOrderId does not duplicate", async ({
  page,
}) => {
  const product = await ensureProduct({
    name: PRODUCT_NAME,
    price: 199,
    cost: 80,
    stock: 25,
  });
  let capturedClientOrderId: string | null = null;
  try {
    await signInAs(page, "cashier");

    // Intercept the Next.js server-action request fired by POS. The
    // payload is plain JSON encoded as a React Flight FormData, but the
    // clientOrderId still appears as a UUID literal in the bytes — so
    // we can pluck it out cheaply for our DB assertion later.
    type CapturedRequest = {
      url: string;
      method: string;
      headers: Record<string, string>;
      postData: Buffer;
    };
    const capturedRef: { value: CapturedRequest | null } = { value: null };
    page.on("request", (request) => {
      if (capturedRef.value) return;
      const headers = request.headers();
      if (!headers["next-action"]) return;
      if (request.method() !== "POST") return;
      const body = request.postDataBuffer();
      if (!body) return;
      const text = body.toString("utf8");
      // POS posts only one server-action per checkout — createOrder. Any
      // other action posts would also include `next-action`, so we
      // require the body to mention clientOrderId before accepting.
      if (!/clientOrderId/.test(text)) return;
      capturedRef.value = {
        url: request.url(),
        method: request.method(),
        headers,
        postData: body,
      };
      const match = text.match(
        /clientOrderId[^a-z0-9-]+([0-9a-f-]{32,40})/i,
      );
      if (match) capturedClientOrderId = match[1] ?? null;
    });

    await page.goto("/pos");
    await page
      .getByRole("button", { name: new RegExp(`Add ${product.name}`, "i") })
      .first()
      .click();
    await page.keyboard.press("Control+Enter");
    await expect(
      page.getByRole("dialog", { name: /take payment/i }),
    ).toBeVisible();
    await page.getByRole("spinbutton").fill("500");
    await page.getByRole("button", { name: /complete order/i }).click();
    await expect(
      page.getByRole("dialog", { name: /order receipt/i }),
    ).toBeVisible();

    const captured = capturedRef.value;
    expect(captured).not.toBeNull();
    if (!captured) throw new Error("createOrder request not captured");

    // Replay the exact same request bytes. Strip hop-by-hop headers and
    // any that Playwright will set for us (Host, Content-Length).
    const replayHeaders: Record<string, string> = { ...captured.headers };
    delete replayHeaders.host;
    delete replayHeaders["content-length"];
    delete replayHeaders["transfer-encoding"];

    const replayResponse = await page.request.post(captured.url, {
      headers: replayHeaders,
      data: captured.postData,
    });
    expect(replayResponse.status()).toBeLessThan(500);

    // Confirm idempotency at the source of truth: at most one order in
    // the DB carries the captured clientOrderId.
    if (capturedClientOrderId) {
      const { default: Order } = await import("@/models/Order");
      const count = await Order.countDocuments({
        clientOrderId: capturedClientOrderId,
      });
      expect(count).toBe(1);
    }
  } finally {
    if (capturedClientOrderId) {
      await deleteOrdersByClientId(capturedClientOrderId);
    }
    await deleteProductByName(PRODUCT_NAME);
  }
});
