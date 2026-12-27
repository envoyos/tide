import tailwindcss from "@tailwindcss/vite"
import viteReact from "@vitejs/plugin-react"
import { createHash } from "node:crypto"
import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs"
import { build, defineConfig, type Plugin } from "vite"
import { manifest } from "./manifest.ts"

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string }

// Content scripts can't be modules, and a module service worker isn't portable (Orion): the hook (in X's page), the
// relay and the background are each built alone as one classic script, after the pages, into the same `dist/`. The
// manifest is written with them.
const SCRIPTS = {
  hook: "src/content/hook.ts",
  relay: "src/content/relay.ts",
  overlay: "src/content/overlay.ts",
  background: "src/background/main.ts"
}

// These two run on every page of X before it loads: a heavy import in either fails the build.
const MAX_BYTES: Partial<Record<string, number>> = { hook: 12_000, relay: 12_000 }

const extension = (mode: string): Plugin => ({
  name: "tide-extension",
  apply: "build",
  async closeBundle() {
    for (const [name, entry] of Object.entries(SCRIPTS)) {
      await build({
        configFile: false,
        plugins: name === "overlay" ? [tailwindcss(), viteReact()] : [],
        define: { "process.env.NODE_ENV": JSON.stringify(mode) },
        mode,
        logLevel: "warn",
        resolve: { tsconfigPaths: true, conditions: ["tide-source", "browser", "module", "development|production"] },
        build: {
          outDir: "dist",
          emptyOutDir: false,
          minify: mode === "production",
          lib: { entry, formats: ["iife"], name: `tide_${name}`, fileName: () => `${name}.js` }
        }
      })
      const { size } = statSync(`dist/${name}.js`)
      const limit = MAX_BYTES[name]
      if (mode === "production" && limit !== undefined && size > limit) {
        throw new Error(`${name}.js is ${size} bytes, over its ${limit}`)
      }
    }

    const digest = createHash("sha256").update(readFileSync("dist/background.js")).digest()
    const background = `background-${digest.toString("hex").slice(0, 8)}.js`
    renameSync("dist/background.js", `dist/${background}`)
    const written = manifest({ version, build: digest.readUInt16BE(0), background })
    writeFileSync("dist/manifest.json", JSON.stringify(written, null, 2))
  }
})

export default defineConfig(({ mode }) => ({
  resolve: { tsconfigPaths: true, conditions: ["tide-source", "browser", "module", "development|production"] },
  plugins: [tailwindcss(), viteReact(), extension(mode)],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    minify: mode === "production",
    rollupOptions: {
      input: { popup: "popup.html", options: "options.html", connect: "connect.html" }
    }
  }
}))
