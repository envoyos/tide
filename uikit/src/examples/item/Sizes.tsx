import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { CopyIcon } from "@envoyos/tide-ui/icons"
import { Item } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const SIZES = ["sm", "md", "lg"] as const

const GABRIEL = teamMember("gabe_stone")

const copyEmail = async () => {
  try {
    await navigator.clipboard.writeText(GABRIEL.email)
  } catch {
    toast.error("Couldn't copy", { description: "Select the email and copy it by hand." })
    return
  }
  toast.success("Email copied", { description: GABRIEL.email })
}

const MEDIA = new Map(
  SIZES.map((size) => [size, <Avatar key={size} name={GABRIEL.name} src={avatar(GABRIEL.username)} size={size} />])
)

const COPY = (
  <Button variant="ghost" size="icon" aria-label="Copy email" onClick={copyEmail}>
    <CopyIcon aria-hidden="true" />
  </Button>
)

export default function Sizes() {
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      {SIZES.map((size) => (
        <Item
          key={size}
          variant="outline"
          size={size}
          media={MEDIA.get(size)}
          title={size === "lg"
            ? "Gabriel Stone, founder, reviewing the design system tokens and release notes"
            : "Gabriel Stone"}
          description={size === "sm"
            ? undefined
            : "gabriel@example.com, last active two hours ago in the Design system project"}
          actions={size === "lg" ? COPY : undefined}
        />
      ))}
    </div>
  )
}
