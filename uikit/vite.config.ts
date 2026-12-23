import { themeBoot } from "@envoyos/tide-ui/lib/theme-boot"
import tailwindcss from "@tailwindcss/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig(({ mode }) => ({
  server: { host: "localhost", port: 4006, strictPort: true },
  base: mode === "artifact" ? "./" : "/",
  resolve: { tsconfigPaths: true },
  plugins: [tailwindcss(), viteReact(), themeBoot()]
}))
