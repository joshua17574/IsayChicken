import { expect, type Page } from "@playwright/test";

type Role = "admin" | "manager" | "cashier" | "kitchen";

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
    kitchen: { username: "kitchen", password: "KitchenPass123!" },
  };
  return {
    username: (process.env[usernameEnv] ?? defaults[role].username).toLowerCase(),
    password: process.env[passwordEnv] ?? defaults[role].password,
  };
}

/**
 * A role-appropriate landing page that the role is authorised to view. Used
 * by `signInAs` to give the post-login navigation a stable destination,
 * since the LoginForm hard-codes `router.push("/dashboard")` which rejects
 * kitchen users.
 */
const LANDING_BY_ROLE: Record<Role, string> = {
  admin: "/dashboard",
  manager: "/dashboard",
  cashier: "/dashboard",
  kitchen: "/kitchen",
};

/**
 * Signs the given page in as `role`. Handles the force-password-change gate
 * that fires for freshly seeded admin users by accepting an optional rotated
 * password (defaults to the one CI uses).
 *
 * After credentials are accepted (which sets the NextAuth session cookie),
 * navigates explicitly to a role-appropriate landing page rather than
 * relying on the LoginForm's hard-coded `router.push("/dashboard")`.
 */
export async function signInAs(
  page: Page,
  role: Role,
  options: { rotatedPassword?: string } = {},
): Promise<void> {
  const { username, password } = credentialsForRole(role);
  const rotated =
    options.rotatedPassword ??
    process.env.E2E_ROTATED_PASSWORD ??
    (role === "admin" ? "AdminPass124!" : password);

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

  const changeHeading = page.getByRole("heading", { name: /change password/i });
  if (await changeHeading.isVisible().catch(() => false)) {
    await page.getByLabel(/current password/i).fill(password);
    await page.getByLabel(/^new password/i).fill(rotated);
    await page.getByLabel(/confirm new password/i).fill(rotated);
    await page.getByRole("button", { name: /update password/i }).click();
  }

  const landing = LANDING_BY_ROLE[role];
  await page.goto(landing, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(new RegExp(`${landing}(\\?|/|$)`));
}
