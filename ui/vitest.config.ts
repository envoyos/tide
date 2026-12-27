import tailwindcss from "@tailwindcss/vite"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    projects: [
      {
        ssr: { resolve: { conditions: ["tide-source", "node", "development"] } },
        test: { name: "unit", include: ["test/unit/**/*.test.{ts,tsx}"] }
      },
      {
        // A test that imports `test/browser/kit.css` renders with the kit's real Tailwind build.
        plugins: [tailwindcss()],
        resolve: { conditions: ["tide-source", "browser", "module", "development|production"] },
        optimizeDeps: {
          entries: ["test/browser/**/*.test.{ts,tsx}"],
          // The scan misses these. Found mid-run, they reload the page and break the tests already loading.
          include: ["@ui-sdk/core/toast", "@ui-sdk/react/collapsible"]
        },
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.{ts,tsx}"],
          browser: { enabled: true, provider: playwright(), headless: true, instances: [{ browser: "chromium" }] }
        }
      }
    ]
  }
})
