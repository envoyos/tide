import { themeValues } from "../../docs/foundations-tokens.ts"
import { CodeBlock, Section } from "../../docs/kit.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Radius and depth",
  group: "Basics",
  order: 3,
  lead:
    "Corners grow with the size of the thing, up to 16px for most surfaces. Depth comes from a hairline plus a long, faint blur, never a hard drop shadow."
}

const RADII = [
  { token: "rounded-xs", size: themeValues("--radius-xs").light, use: "Checkbox, kbd" },
  { token: "rounded-sm", size: themeValues("--radius-sm").light, use: "28px buttons" },
  { token: "rounded-md", size: themeValues("--radius-md").light, use: "Fields, 40px buttons, nav items" },
  { token: "rounded-lg", size: themeValues("--radius-lg").light, use: "Cards, 48px buttons, menus" },
  { token: "rounded-xl", size: themeValues("--radius-xl").light, use: "Grouped lists, 52px buttons" },
  { token: "rounded-2xl", size: themeValues("--radius-2xl").light, use: "Trays and dialogs" },
  { token: "rounded-3xl", size: themeValues("--radius-3xl").light, use: "Hero cards, marketing stages" },
  { token: "rounded-full", size: "Fully round", use: "Pills, avatars, switches" }
] as const

// Steps that share a size are one swatch, so equal corners never read as a scale.
const RADIUS_GROUPS = RADII.reduce<Array<{ tokens: Array<string>; size: string; uses: Array<string> }>>(
  (groups, radius) => {
    const same = groups.find((group) => group.size === radius.size)
    if (same === undefined) groups.push({ tokens: [radius.token], size: radius.size, uses: [radius.use] })
    else {
      same.tokens.push(radius.token)
      same.uses.push(radius.use)
    }
    return groups
  },
  []
)

const SHADOWS = [
  {
    token: "shadow-hairline",
    use: "Grouped lists, code, inputs on white",
    className: "shadow-hairline"
  },
  { token: "shadow-card", use: "Name cards and list cards", className: "shadow-card" },
  { token: "shadow-raised", use: "Hovered cards", className: "shadow-raised" },
  { token: "shadow-popover", use: "Popovers, selects, hover cards", className: "shadow-popover" },
  { token: "shadow-overlay", use: "Trays and dialogs", className: "shadow-overlay" },
  { token: "shadow-menu", use: "Menus, selects and toasts", className: "shadow-menu" },
  { token: "shadow-knob", use: "Switch knobs, slider thumbs, the selected tab", className: "shadow-knob" }
] as const

export default function RadiusPage() {
  return (
    <>
      <Section title="Radius">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RADIUS_GROUPS.map((group) => (
            <div key={group.size} className="flex flex-col gap-3">
              <div className={`h-24 bg-bg-3 ${group.tokens[0] ?? ""}`} />
              <div className="flex flex-col">
                <span className="font-mono text-[12px] text-fg">{group.tokens.join(", ")}</span>
                <span className="text-[13px] text-fg-muted">
                  {group.size}: {group.uses.join(". ")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Elevation">
        <div className="grid grid-cols-1 gap-6 rounded-2xl bg-bg p-8 shadow-hairline sm:grid-cols-3">
          {SHADOWS.map((shadow) => (
            <div key={shadow.token} className="flex flex-col gap-3">
              <div className={`h-28 rounded-2xl bg-bg dark:bg-popover ${shadow.className}`} />
              <div className="flex flex-col">
                <span className="font-mono text-[12px] text-fg">{shadow.token}</span>
                <span className="text-[13px] text-fg-muted">{shadow.use}</span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Focus"
        lead="A 2px gap in the surface color, then a 2px accent ring. Shown only for keyboard focus."
      >
        <div className="flex flex-wrap gap-4 rounded-2xl bg-bg p-8 shadow-hairline">
          <span className="inline-flex h-12 items-center rounded-lg bg-ink px-5 font-[550] text-on-ink shadow-focus">
            Save changes
          </span>
          <span className="inline-flex h-12 w-64 items-center rounded-md bg-bg px-4 text-fg shadow-focus">
            jane@example.com
          </span>
        </div>
        <CodeBlock code={`<button className="focus-ring">…</button>`} />
      </Section>
    </>
  )
}
