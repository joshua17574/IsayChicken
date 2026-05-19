/**
 * Role-based route guard E2E.
 *
 * Each dashboard route enforces a role via a server-side redirect in
 * `<role>/page.tsx` (`if (!canAccess(user.role, [...])) redirect("/dashboard")`).
 * These tests verify that the guards actually run for non-admin roles —
 * the happy-path spec only signs in as admin.
 */
import { expect, test, type Page } from "@playwright/test";

type SeededRole = "admin" | "manager" | "cashier" | "kitchen";

const credentials: Record<SeededRole, { username: string; password: string }> = {
  admin: {
    username: process.env.E2E_ADMIN_USERNAME ?? "isay",
    password: process.env.SEED_ADMIN_PASSWORD ?? "AdminPass123!",
  },
  manager: {
    username: process.env.E2E_MANAGER_USERNAME ?? "manager",
    password: process.env.SEED_MANAGER_PASSWORD ?? "ManagerPass123!",
  },
  cashier: {
    username: process.env.E2E_CASHIER_USERNAME ?? "cashier",
    password: process.env.SEED_CASHIER_PASSWORD ?? "CashierPass123!",
  },
  kitchen: {
    username: process.env.E2E_KITCHEN_USERNAME ?? "kitchen",
    password: process.env.SEED_KITCHEN_PASSWORD ?? "KitchenPass123!",
  },
};

async function signInAs(page: Page, role: SeededRole) {
  const { username, password } = credentials[role];
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();

  // Some seeded users may be flagged for password change; ride out the
  // /change-password redirect if it appears.
  if (
    await page
      .getByRole("heading", { name: /change password/i })
      .isVisible()
      .catch(() => false)
  ) {
    const rotated = `${password}!`;
    await page.getByLabel(/current password/i).fill(password);
    await page.getByLabel(/^new password/i).fill(rotated);
    await page.getByLabel(/confirm new password/i).fill(rotated);
    await page.getByRole("button", { name: /update password/i }).click();
  }

  await expect(page).toHaveURL(/\/dashboard|\/pos|\/kitchen|\/orders/);
}

async function assertRedirectsAwayFrom(page: Page, target: string) {
  await page.goto(target);
  await expect(page).not.toHaveURL(new RegExp(`${target}/?$`));
}

test.describe("admin can reach admin-only routes", () => {
  test("admin can open /employees", async ({ page }) => {
    await signInAs(page, "admin");
    await page.goto("/employees");
    await expect(page).toHaveURL(/\/employees/);
    await expect(
      page.getByRole("heading", { name: /employees|users/i }).first(),
    ).toBeVisible();
  });
});

test.describe("manager guards", () => {
  test("manager can reach /products but is redirected away from /employees", async ({ page }) => {
    await signInAs(page, "manager");
    await page.goto("/products");
    await expect(page).toHaveURL(/\/products/);
    await assertRedirectsAwayFrom(page, "/employees");
  });
});

test.describe("cashier guards", () => {
  test("cashier is redirected away from admin/manager routes", async ({ page }) => {
    await signInAs(page, "cashier");
    await assertRedirectsAwayFrom(page, "/employees");
    await assertRedirectsAwayFrom(page, "/products");
  });
});

test.describe("kitchen guards", () => {
  test("kitchen is redirected away from non-kitchen routes", async ({ page }) => {
    await signInAs(page, "kitchen");
    await assertRedirectsAwayFrom(page, "/employees");
    await assertRedirectsAwayFrom(page, "/products");
    await assertRedirectsAwayFrom(page, "/pos");
  });
});
