import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    projects: [
      {
        // Workspace packages from their sources, as in the browser project: a parser change is tested before a build.
        ssr: { resolve: { conditions: ["tide-source", "node", "development"] } },
        test: { name: "unit", include: ["test/unit/**/*.test.{ts,tsx}"] }
      },
      {
        resolve: { conditions: ["tide-source", "browser", "module", "development|production"] },
        // The upload test loads the generated API client. Late prebundling reloads the test page on a cold checkout.
        optimizeDeps: {
          entries: ["test/browser/**/*.test.{ts,tsx}"],
          include: [
            "effect/Clock",
            "effect/Duration",
            "effect/Semaphore",
            "effect/Struct",
            "effect/ai/AgUiSchema",
            "effect/http-api/HttpApi",
            "effect/http-api/HttpApiClient",
            "effect/http-api/HttpApiEndpoint",
            "effect/http-api/HttpApiError",
            "effect/http-api/HttpApiGroup",
            "effect/http-api/HttpApiMiddleware",
            "effect/http-api/HttpApiSchema",
            "effect/http-api/HttpApiSecurity",
            "effect/http-api/OpenApi",
            "effect/http",
            "effect/http/FetchHttpClient",
            "effect/http/HttpClient",
            "effect/http/HttpClientRequest",
            "effect/testing/TestClock"
          ]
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
