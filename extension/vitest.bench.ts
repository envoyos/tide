// The extension's cost, measured in Chromium: `pnpm --filter @envoyos/tide-extension bench`. Not part of `pnpm check`:
// a run takes under a minute and writes 500 MB to IndexedDB.
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: { conditions: ["tide-source", "browser", "module", "development|production"] },
  test: {
    name: "bench",
    include: ["test/bench/**/*.bench.ts"],
    silent: false,
    fileParallelism: false,
    browser: { enabled: true, provider: playwright(), headless: true, instances: [{ browser: "chromium" }] }
  }
})
