import { expect, test } from "@playwright/test";

import { signInAs } from "./helpers/auth";
import {
  connectTestDb,
  deleteProductByName,
  ensureProduct,
} from "./helpers/db";

/**
 * Concurrency / oversell protection: two cashier sessions race to buy the
 * single remaining unit. The server's atomic `Product.findOneAndUpdate`
 * with `stock: { $gte: quantity }` must accept exactly one and reject the
 * other.
 *
 * We drive the race through the real /pos UI so the createOrder server
 * action — and all its rate-limit + stock checks — are exercised.
 */

const PRODUCT_NAME = "E2E Oversell Single Unit";

test.beforeAll(async () => {
  await connectTestDb();
});

test("only one of two simultaneous orders for the last unit succeeds", async ({
  browser,
}) => {
  const product = await ensureProduct({
    name: PRODUCT_NAME,
    price: 250,
    cost: 100,
    stock: 1,
  });
  try {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await signInAs(pageA, "cashier");
      await signInAs(pageB, "cashier");

      await pageA.goto("/pos");
      await pageB.goto("/pos");

      const addButton = new RegExp(`Add ${product.name}`, "i");
      await pageA.getByRole("button", { name: addButton }).first().click();
      await pageB.getByRole("button", { name: addButton }).first().click();

      // Open the take-payment dialog on both pages.
      await pageA.keyboard.press("Control+Enter");
      await pageB.keyboard.press("Control+Enter");
      await expect(
        pageA.getByRole("dialog", { name: /take payment/i }),
      ).toBeVisible();
      await expect(
        pageB.getByRole("dialog", { name: /take payment/i }),
      ).toBeVisible();

      await pageA.getByRole("spinbutton").fill("1000");
      await pageB.getByRole("spinbutton").fill("1000");

      // Race the submission.
      const submitA = pageA
        .getByRole("button", { name: /complete order/i })
        .click();
      const submitB = pageB
        .getByRole("button", { name: /complete order/i })
        .click();
      await Promise.all([submitA, submitB]);

      // After both attempts settle, exactly one page should show the
      // receipt dialog (success) and the other should surface a toast
      // mentioning insufficient stock / unavailable / out of stock.
      const successA = pageA.getByRole("dialog", { name: /order receipt/i });
      const successB = pageB.getByRole("dialog", { name: /order receipt/i });

      const oneSucceeded = await Promise.race([
        successA.waitFor({ state: "visible", timeout: 15_000 }).then(() => "A"),
        successB.waitFor({ state: "visible", timeout: 15_000 }).then(() => "B"),
      ]).catch(() => null);
      expect(oneSucceeded).not.toBeNull();

      // The loser should not also produce a receipt — give the slower
      // attempt time to fail and check that the dialog never opens.
      const loser = oneSucceeded === "A" ? pageB : pageA;
      const loserSuccess = oneSucceeded === "A" ? successB : successA;
      await expect(loserSuccess).toBeHidden({ timeout: 8000 });

      // Confirm via the loser's UI that the error path fired. The POS
      // surfaces server errors via a sonner toast.
      const errorToast = loser
        .getByText(/insufficient|out of stock|unavailable|stock/i)
        .first();
      await expect(errorToast).toBeVisible({ timeout: 8000 });
    } finally {
      await contextA.close();
      await contextB.close();
    }
  } finally {
    await deleteProductByName(PRODUCT_NAME);
  }
});
