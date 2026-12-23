import { parseSync, type Plugin } from "vite"

// A snippet is copied into an app, so it may import only what web can: never a catalog helper. Sample data is the one
// exception, because product components take domain records that are too long to repeat in every example.
const APP_IMPORTS = [
  /^react$/,
  /^@envoyos\/tide-ui\//,
  /^@envoyos\/tide-domain(\/|$)/,
  /^effect(\/|$)/,
  /^lucide-react$/,
  /^motion\/react$/,
  /^torph\/react$/,
  /^@tanstack\/react-router$/,
  /^@ui-sdk\/core\//
]

const SAMPLES = "/src/docs/samples/"

const QUERY = "?example"

const allowed = (from: string, file: string) =>
  APP_IMPORTS.some((pattern) => pattern.test(from))
  || (from.startsWith(".") && new URL(from, "file://" + file).pathname.includes(SAMPLES))

/**
 * Checks an example module and returns the code its preview shows: the whole file, as written.
 *
 * @throws When the example imports a module an app could not, so its snippet would not run when copied.
 */
export function exampleSource(file: string, source: string): string {
  const { program, errors } = parseSync(file, source)
  if (errors.length > 0) throw new Error(`${file} does not parse: ${errors[0]?.message}`)

  for (const statement of program.body) {
    if (
      statement.type !== "ImportDeclaration"
      && statement.type !== "ExportNamedDeclaration"
      && statement.type !== "ExportAllDeclaration"
    ) continue

    const from = statement.source?.value
    if (from !== undefined && !allowed(from, file)) {
      throw new Error(
        `${file} imports "${from}". An example may import only what web can, plus sample data from src/docs/samples, `
          + "so its snippet runs when copied."
      )
    }
  }

  return source
}

/**
 * Serves `Example.tsx?example` as `{ Component, source }`, so a preview renders the module and shows that same module's
 * code. A snippet therefore cannot drift from what the preview renders.
 */
export const catalogExamples: Plugin = {
  name: "tide-catalog-examples",
  enforce: "pre",
  transform(source, id) {
    if (!id.endsWith(QUERY)) return

    const file = id.slice(0, -QUERY.length)
    const snippet = exampleSource(file, source)
    const module = JSON.stringify("./" + file.slice(file.lastIndexOf("/") + 1))
    return `import Component from ${module}\nexport default { Component, source: ${JSON.stringify(snippet)} }`
  }
}
