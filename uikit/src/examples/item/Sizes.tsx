import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { Item } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"
import { CopyIcon } from "lucide-react"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const SIZES = ["sm", "md", "lg"] as const

const GUILLERMO = teamMember("rauchg")

const copyEmail = async () => {
  try {
    await navigator.clipboard.writeText(GUILLERMO.email)
  } catch {
    toast.error("Couldn't copy", { description: "Select the email and copy it by hand." })
    return
  }
  toast.success("Email copied", { description: GUILLERMO.email })
}

const MEDIA = new Map(
  SIZES.map((size) => [size, <Avatar key={size} name={GUILLERMO.name} src={avatar(GUILLERMO.username)} size={size} />])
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
            ? "Guillermo Rauch, founder, reviewing the design system tokens and release notes"
            : "Guillermo Rauch"}
          description={size === "sm"
            ? undefined
            : "guillermo@example.com, last active two hours ago in the Design system project"}
          actions={size === "lg" ? COPY : undefined}
        />
      ))}
    </div>
  )
}
