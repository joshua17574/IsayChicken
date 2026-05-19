import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3000);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          PORT: String(port),
          MONGODB_URI: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/isaychicken_e2e",
          NEXTAUTH_SECRET:
            process.env.NEXTAUTH_SECRET ?? "e2e-secret-do-not-use-in-production",
          NEXTAUTH_URL: baseURL,
          PAYMONGO_WEBHOOK_SECRET:
            process.env.PAYMONGO_WEBHOOK_SECRET ??
            "whsec_e2e_test_do_not_use_in_production",
        },
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
