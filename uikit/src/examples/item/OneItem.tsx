import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"

import { BRAND_COLORS } from "../../docs/samples/workspaces.ts"

const WEBSITE = <Avatar name="Website" shape="square" color={BRAND_COLORS.violet} />
const ACTIVE = (
  <Badge tone="live" dot="pulse">
    Active
  </Badge>
)

export default function OneItem() {
  return (
    <ItemGroup className="w-full max-w-[440px]">
      <Item media={WEBSITE} title="Website" description="The only project here" actions={ACTIVE} />
    </ItemGroup>
  )
}
