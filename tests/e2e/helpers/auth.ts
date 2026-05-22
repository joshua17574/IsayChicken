import { expect, type Page } from "@playwright/test";

type Role = "admin" | "manager" | "cashier";

type Credential = {
  username: string;
  password: string;
};

/**
 * Reads credentials from env vars matching the seed script's defaults.
 * Each role's username defaults to the seed script's `defaultUsername`,
 * and the password defaults to the SEED_*_PASSWORD used in CI.
 */
export function credentialsForRole(role: Role): Credential {
  const passwordEnv = `SEED_${role.toUpperCase()}_PASSWORD`;
  const usernameEnv = `SEED_${role.toUpperCase()}_USERNAME`;
  const defaults: Record<Role, Credential> = {
    admin: { username: "isay", password: "AdminPass123!" },
    manager: { username: "manager", password: "ManagerPass123!" },
    cashier: { username: "cashier", password: "CashierPass123!" },
  };
  return {
    username: (process.env[usernameEnv] ?? defaults[role].username).toLowerCase(),
    password: process.env[passwordEnv] ?? defaults[role].password,
  };
}

/**
 * Signs the given page in as `role`. The login form pushes everyone to
 * `/dashboard`, which all remaining roles can reach.
 */
export async function signInAs(page: Page, role: Role): Promise<void> {
  const { username, password } = credentialsForRole(role);

  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);

  // Wait for the NextAuth callback so the session cookie is committed before
  // we navigate away. Without this we race the cookie set vs. the next goto.
  const sessionResponse = page.waitForResponse(
    (resp) =>
      resp.url().includes("/api/auth/callback/credentials") &&
      resp.request().method() === "POST",
  );
  await page.getByRole("button", { name: /sign in/i }).click();
  await sessionResponse.catch(() => undefined);

  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/dashboard(\?|\/|$)/);
}
