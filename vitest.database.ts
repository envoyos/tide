import { defineConfig } from "vitest/config"

export default defineConfig({
  ssr: { resolve: { conditions: ["tide-source", "node", "development"] } },
  test: {
    include: ["server/test/integration/**/*.test.ts"],
    globalSetup: ["./server/test/utils/Postgres.ts"],
    maxWorkers: 5
  }
})
