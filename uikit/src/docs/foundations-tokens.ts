// ui exports only the bundled stylesheet, so the catalog reads the two source files directly. The foundation pages
// then show the values the app renders, and a token change in ui shows up here without a second edit.
import darkSource from "../../../ui/src/styles/dark.css?raw"
import lightSource from "../../../ui/src/styles/index.css?raw"

function block(source: string, opener: string): string {
  const start = source.indexOf(opener)
  if (start === -1) throw new Error(`Missing ${opener} block in the ui stylesheet`)
  const end = source.indexOf("\n}", start)
  return source.slice(start + opener.length, end)
}

function properties(body: string): ReadonlyMap<string, string> {
  const uncommented = body.replaceAll(/\/\*[\s\S]*?\*\//g, "")
  return new Map(
    Array.from(uncommented.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g), ([, name = "", value = ""]) => [name, value.trim()])
  )
}

const LIGHT = properties(block(lightSource, "@theme {"))
const DARK = properties(block(darkSource, ".dark {"))

/** A custom property's value in each theme, as declared in ui. Dark falls back to light where `.dark` keeps it. */
export function themeValues(variable: string): { readonly light: string; readonly dark: string } {
  const light = LIGHT.get(variable)
  if (light === undefined) throw new Error(`${variable} is not declared in the ui stylesheet`)
  return { light, dark: DARK.get(variable) ?? light }
}
