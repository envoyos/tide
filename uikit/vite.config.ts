import { themeBoot } from "@envoyos/tide-ui/lib/theme-boot"
import tailwindcss from "@tailwindcss/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { catalogExamples } from "./catalog-examples.ts"

export default defineConfig(({ mode }) => ({
  server: { host: "localhost", port: 4006, strictPort: true },
  base: mode === "artifact" ? "./" : "/",
  resolve: { tsconfigPaths: true },
  // The dependency scan does not follow `?example` imports, so without these entries a cold cache would meet an
  // example's dependencies only as its page loaded, and Vite would optimize them again mid-session.
  optimizeDeps: { entries: ["index.html", "src/examples/**/*.tsx"] },
  plugins: [catalogExamples, tailwindcss(), viteReact(), themeBoot()]
}))
