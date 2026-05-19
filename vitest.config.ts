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
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/lib/**/*.ts", "src/server/**/*.ts"],
      exclude: [
        "src/lib/**/*.test.ts",
        "src/lib/__tests__/**",
        "src/server/**/*.test.ts",
        "src/server/__tests__/**",
      ],
    },
  },
});
