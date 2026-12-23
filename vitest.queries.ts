import { defineConfig } from "vitest/config"

// The query benchmark (`pnpm bench:queries`): its own PostgreSQL, logging every plan. Never part of `pnpm check`.
export default defineConfig({
  ssr: { resolve: { conditions: ["tide-source", "node", "development"] } },
  test: {
    include: ["server/bench/**/*.test.ts"],
    globalSetup: ["./server/bench/Postgres.ts"],
    // The report is the test's output.
    silent: false,
    // oxlint-disable-next-line landmines/no-flake-masking -- a benchmark, not a test: seeding a year takes minutes.
    testTimeout: 1_800_000
  }
})
