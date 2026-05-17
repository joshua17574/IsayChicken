import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const adminUsername =
  process.env.E2E_ADMIN_USERNAME ?? process.env.E2E_ADMIN_EMAIL ?? "isay";
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "AdminPass123!";
const rotatedPassword = process.env.E2E_ROTATED_PASSWORD ?? "AdminPass124!";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(adminUsername);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: /sign in/i }).click();

  if (await page.getByRole("heading", { name: /change password/i }).isVisible().catch(() => false)) {
    await page.getByLabel(/current password/i).fill(adminPassword);
    await page.getByLabel(/^new password/i).fill(rotatedPassword);
    await page.getByLabel(/confirm new password/i).fill(rotatedPassword);
    await page.getByRole("button", { name: /update password/i }).click();
  }

  await expect(page).toHaveURL(/\/dashboard|\/pos/);
}

test("cashier can place an order, view kitchen flow, and pass accessibility smoke checks", async ({ page }) => {
  await signIn(page);

  const accessibilityScan = await new AxeBuilder({ page }).analyze();
  expect(accessibilityScan.violations).toEqual([]);

  await page.goto("/pos");
  await expect(page.getByText("Current order")).toBeVisible();
  await page.getByRole("button", { name: /Add 1pc Fried Chicken with Rice/i }).click();
  await expect(page.getByText("1 item")).toBeVisible();
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("dialog", { name: /take payment/i })).toBeVisible();
  await page.getByRole("spinbutton").fill("1000");
  await page.getByRole("button", { name: /complete order/i }).click();
  await expect(page.getByRole("dialog", { name: /order receipt/i })).toBeVisible();
  await page.getByRole("button", { name: /^close$/i }).click();

  await page.goto("/kitchen");
  await expect(page.getByText(/pending|preparing|ready/i).first()).toBeVisible();
  const startPrep = page.getByRole("button", { name: /start prep|preparing/i }).first();
  if (await startPrep.isVisible().catch(() => false)) await startPrep.click();
  const markReady = page.getByRole("button", { name: /mark ready|ready/i }).first();
  if (await markReady.isVisible().catch(() => false)) await markReady.click();

  await page.goto("/orders");
  await expect(page.getByText(/1pc Fried Chicken with Rice/i).first()).toBeVisible();
});
