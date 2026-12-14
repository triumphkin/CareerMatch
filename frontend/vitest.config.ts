import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup/unit.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    passWithNoTests: false,
    clearMocks: true,
    restoreMocks: true,
    maxWorkers: 2,
  },
});
