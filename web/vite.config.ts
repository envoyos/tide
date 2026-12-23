import { assetDelivery } from "@envoyos/runtime/Server"
import { themeBoot } from "@envoyos/tide-ui/lib/theme-boot"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  envDir: false,
  resolve: { tsconfigPaths: true, conditions: ["tide-source", "browser", "module", "development|production"] },
  plugins: [
    assetDelivery(),
    tailwindcss(),
    tanstackRouter({ target: "react", autoCodeSplitting: true, quoteStyle: "double", semicolons: false }),
    viteReact(),
    themeBoot()
  ],
  server: { host: "localhost", port: 4005, strictPort: true },
  build: { outDir: "../dist/web", emptyOutDir: true }
})
