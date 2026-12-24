import tailwindcss from "@tailwindcss/vite"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"
import { answered, serve } from "./test/browser/commands/serve.ts"

export default defineConfig({
  test: {
    projects: [
      {
        // The root run resolves workspace packages to their sources. Match it, or this project tests stale builds.
        ssr: { resolve: { conditions: ["tide-source", "node", "development"] } },
        test: { name: "unit", include: ["test/unit/**/*.test.ts"] }
      },
      {
        // A test that imports `src/styles.css` renders with the app's real Tailwind build.
        plugins: [tailwindcss()],
        resolve: { conditions: ["tide-source", "browser", "module", "development|production"] },
        optimizeDeps: {
          entries: ["test/browser/**/*.test.{ts,tsx}"],
          // The scan misses these. Found mid-run, they reload the page and break the test that loaded them.
          include: ["@envoyos/tide-ui > @ui-sdk/react/alert-dialog", "effect/reactivity/AsyncResult", "torph/react"]
        },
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
