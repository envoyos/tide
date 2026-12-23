import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Item, ItemLink } from "@envoyos/tide-ui/item"

import { BRAND_COLORS } from "../../docs/samples/workspaces.ts"

const VARIANTS = ["plain", "outline", "card", "muted"] as const

const WEBSITE = <Avatar name="Website" shape="square" color={BRAND_COLORS.violet} />
const TITLE = <ItemLink href="#variants">Website</ItemLink>
const ACTIVE = (
  <Badge tone="live" dot="pulse">
    Active
  </Badge>
)

export default function Variants() {
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-4">
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-col items-center gap-3">
          <Item
            variant={variant}
            interactive
            media={WEBSITE}
            title={TITLE}
            description="Marketing site and docs"
            actions={ACTIVE}
          />
          <span className="font-mono text-[11px] text-fg-subtle">{variant}</span>
        </div>
      ))}
    </div>
  )
}
