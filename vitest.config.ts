import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "text", "json-summary", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      // Type-only modules have no runtime code; the Leaflet canvas needs a real browser (covered by the mocked map tests).
      exclude: ["src/**/*.d.ts", "src/lib/domain/types.ts", "src/lib/prompts/types.ts", "src/app/layout.tsx", "src/components/map/LeafletMapCanvas.tsx"],
      thresholds: {
        lines: 97,
        statements: 97,
        functions: 95,
        branches: 88,
      },
    },
  },
});
