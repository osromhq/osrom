import { defineConfig } from "vitest/config";
import path from "node:path";

// End-to-end: starts a local anvil node, deploys the Foundry build output, exercises both contracts.
// Requires `forge build` in ../contracts and anvil on PATH (or ANVIL_BIN).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { environment: "node", include: ["e2e/**/*.e2e.ts"], testTimeout: 180_000, hookTimeout: 60_000 },
});
