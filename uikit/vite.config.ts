import { readFile } from "node:fs/promises"

import { themeBoot } from "@envoyos/tide-ui/lib/theme-boot"
import tailwindcss from "@tailwindcss/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

import { catalogExamples } from "./catalog-examples.ts"

const META = /^export const meta: PageMeta = (\{[\s\S]*?\n\})$/m

/**
 * Serves a page's `meta` alone for `page.tsx?meta`, so the registry lists every page without loading any. The block must
 * be a literal, because nothing else of the module comes with it.
 */
function pageMeta(): Plugin {
  return {
    name: "uikit-page-meta",
    enforce: "pre",
    async load(id) {
      const [file = "", query] = id.split("?")
      if (query !== "meta") return null
      this.addWatchFile(file)
      const block = META.exec(await readFile(file, "utf8"))?.[1]
      if (block === undefined) this.error(`${file} has no \`export const meta: PageMeta = {…}\` block`)
      return `export const meta = ${block}\n`
    }
  }
}

export default defineConfig(({ mode }) => ({
  server: { host: "localhost", port: 4006, strictPort: true },
  base: mode === "artifact" ? "./" : "/",
  resolve: { tsconfigPaths: true, conditions: ["tide-source", "browser", "module", "development|production"] },
  // The dependency scan does not follow `?example` imports, so without these entries a cold cache would meet an
  // example's dependencies only as its page loaded, and Vite would optimize them again mid-session.
  optimizeDeps: { entries: ["index.html", "src/examples/**/*.tsx"] },
  plugins: [pageMeta(), catalogExamples, tailwindcss(), viteReact(), themeBoot()]
}))
