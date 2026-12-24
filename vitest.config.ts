import { defineConfig } from "vitest/config"

export default defineConfig({
  ssr: { resolve: { conditions: ["tide-source", "node", "development"] } },
  test: {
    include: ["{domain,x,server,web,ui,uikit,extension,scripts}/test/**/*.test.{ts,tsx}"],
    exclude: ["**/test/browser/**", "server/test/integration/**"]
  }
})
