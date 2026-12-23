import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"
import { answered, serve } from "./test/browser/commands/serve.ts"

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["test/unit/**/*.test.ts"] } },
      {
        resolve: { conditions: ["tide-source", "browser", "module", "development|production"] },
        optimizeDeps: { entries: ["test/browser/**/*.test.{ts,tsx}"] },
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.{ts,tsx}"],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
            commands: { serve, answered }
          }
        }
      }
    ]
  }
})
