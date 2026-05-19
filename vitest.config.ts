import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    env: {
      TRUST_PROXY_HEADERS: "true",
    },
    globals: true,
    include: ["src/**/__tests__/**/*.test.ts", "src/**/*.test.ts"],
    // Bumped from the vitest default to absorb the cold-start cost of
    // `mongodb-memory-server`'s first download/spawn on CI runners.
    testTimeout: 30_000,
    hookTimeout: 120_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov", "json-summary"],
      reportsDirectory: "./coverage",
      // Cover both the lib helpers AND the heavy server modules.
      include: ["src/lib/**/*.ts", "src/server/**/*.ts"],
      exclude: [
        "src/lib/**/*.test.ts",
        "src/lib/__tests__/**",
        "src/server/**/*.test.ts",
        "src/server/__tests__/**",
      ],
      // Coverage threshold: fail the build if any of the listed server
      // modules drops below 80% line coverage. The threshold applies on a
      // per-file basis so a regression in any one module breaks CI even
      // if the overall average stays above 80.
      thresholds: {
        "src/server/slicing.ts": { lines: 80 },
        "src/server/profit.ts": { lines: 80 },
        "src/server/products.ts": { lines: 80 },
        "src/server/sales.ts": { lines: 80 },
        "src/server/purchases.ts": { lines: 80 },
        "src/server/deliveries.ts": { lines: 80 },
        "src/server/productionRuns.ts": { lines: 80 },
      },
    },
  },
});
