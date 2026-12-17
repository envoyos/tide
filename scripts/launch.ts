/** Report the production Home graph without counting lazy routes as startup downloads. */
import { gzipSync } from "node:zlib"
import { build } from "vite"

const roots = ["index", "client", "router", "_app", "home", "HomeScreen"]
const budget = 300_000

await build({
  root: "web",
  logLevel: "warn",
  plugins: [{
    name: "tide-launch-report",
    generateBundle(_, bundle) {
      const seen = new Set<string>()
      const weights = new Map<string, number>()
      let bytes = 0
      function visit(file: string) {
        const chunk = bundle[file]
        if (!chunk || chunk.type !== "chunk" || seen.has(file)) return
        seen.add(file)
        const size = gzipSync(chunk.code).length
        bytes += size
        console.log(file, size)
        for (const [id, mod] of Object.entries(chunk.modules)) {
          const path = id.split("/node_modules/").at(-1)!
          const name = path === id ? "workspace" : path.split("/").slice(0, path.startsWith("@") ? 2 : 1).join("/")
          weights.set(name, (weights.get(name) ?? 0) + mod.renderedLength)
          if (
            /\/(AskConversation|CommandPalette|SettingsFrame|suggestion-editor|ScheduleSuggestion)\.tsx$/.test(id) ||
            id.endsWith("/web/src/lib/api/transfer.ts") ||
            /\/web\/src\/features\/(trial|review)\//.test(id)
          ) {
            throw new Error("Unexpected startup dependency: " + id)
          }
        }
        chunk.imports.forEach(visit)
      }
      const chunks = Object.values(bundle).filter((chunk) => chunk.type === "chunk")
      for (const chunk of chunks) if (chunk.isEntry || roots.includes(chunk.name)) visit(chunk.fileName)
      if (
        !chunks.some((chunk) =>
          seen.has(chunk.fileName) && Object.keys(chunk.modules).some((id) => id.endsWith("/HomeScreen.tsx"))
        )
      ) throw new Error("Missing Home route in launch report")
      console.log("Initial JS gzip bytes", bytes, "chunks", seen.size)
      console.log(
        "Largest contributors by rendered module bytes",
        Array.from(weights).sort((a, b) => b[1] - a[1]).slice(0, 20)
      )
      if (bytes > budget) {
        console.warn("::warning::Tide initial JS exceeds the 300 kB gzip target by " + (bytes - budget) + " bytes")
      }
    }
  }]
})
