import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"
import { ownFrame } from "./test/browser/commands/ownFrame.ts"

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
            "@effect/atom-react/Hooks",
            "@effect/atom-react/RegistryContext",
            "@envoyos/tide-ui > @tanstack/charts",
            "@envoyos/tide-ui > @tanstack/charts/crosshair",
            "@envoyos/tide-ui > @tanstack/charts/react/tooltip",
            "@envoyos/tide-ui > @tanstack/charts/scales/band",
            "@envoyos/tide-ui > @tanstack/charts/scales/linear",
            "@envoyos/tide-ui > @tanstack/charts/scales/point",
            "@envoyos/tide-ui > @tanstack/charts/tooltip",
            "@envoyos/tide-ui > @ui-sdk/react/alert-dialog",
            "@envoyos/tide-ui > @ui-sdk/react/field",
            "@envoyos/tide-ui > @ui-sdk/react/input",
            "@envoyos/tide-ui > @ui-sdk/react/label",
            "@envoyos/tide-ui > @ui-sdk/react/switch",
            "effect/Cause",
            "effect/Clock",
            "effect/Duration",
            "effect/Fiber",
            "effect/FiberHandle",
            "effect/Schedule",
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
            "effect/reactivity/AsyncResult",
            "effect/reactivity/Atom",
            "effect/reactivity/AtomRegistry",
            "effect/testing/TestClock"
          ]
        },
        test: {
          name: "browser",
          include: ["test/browser/**/*.test.{ts,tsx}"],
          setupFiles: ["test/browser/ownFrame.ts"],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
            commands: { ownFrame }
          }
        }
      }
    ]
  }
})
