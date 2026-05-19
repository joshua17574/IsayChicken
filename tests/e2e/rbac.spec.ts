import { expect, test, type Page } from "@playwright/test";

import { signInAs } from "./helpers/auth";

/**
 * RBAC smoke: cashiers and kitchen staff must not reach admin-only routes.
 * The dashboard layout calls `redirect("/dashboard")` for unauthorised
 * roles; we just assert the final URL after navigation.
 */

const ADMIN_ONLY_PATHS = [
  "/employees",
  "/settings",
  "/audit",
];

const ADMIN_OR_MANAGER_PATHS = ["/reports"];

async function expectRedirectedAwayFrom(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page).not.toHaveURL(new RegExp(`${path}(\\?|$|/)`));
  // The middleware/page redirects authenticated-but-unauthorised users to
  // /dashboard. Stay loose and just verify we left the gated route.
  await expect(page).toHaveURL(/\/dashboard|\/pos|\/kitchen|\/orders|\/login/);
}

async function expectReachable(page: Page, path: string) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(new RegExp(`${path}(\\?|$|/)`));
}

test.describe("RBAC route guards", () => {
  test("cashier is redirected away from admin-only routes", async ({ page }) => {
    await signInAs(page, "cashier");
    for (const path of ADMIN_ONLY_PATHS) {
      await expectRedirectedAwayFrom(page, path);
    }
    for (const path of ADMIN_OR_MANAGER_PATHS) {
      await expectRedirectedAwayFrom(page, path);
    }
  });

  test("kitchen staff is redirected away from admin/manager routes", async ({
    page,
  }) => {
    await signInAs(page, "kitchen");
    for (const path of [...ADMIN_ONLY_PATHS, ...ADMIN_OR_MANAGER_PATHS]) {
      await expectRedirectedAwayFrom(page, path);
    }
  });

  test("manager can reach reports but not admin-only routes", async ({
    page,
  }) => {
    await signInAs(page, "manager");
    for (const path of ADMIN_OR_MANAGER_PATHS) {
      await expectReachable(page, path);
    }
    for (const path of ADMIN_ONLY_PATHS) {
      await expectRedirectedAwayFrom(page, path);
    }
  });

  test("admin can reach every gated route", async ({ page }) => {
    await signInAs(page, "admin");
    for (const path of [...ADMIN_ONLY_PATHS, ...ADMIN_OR_MANAGER_PATHS]) {
      await expectReachable(page, path);
    }
  });
});
