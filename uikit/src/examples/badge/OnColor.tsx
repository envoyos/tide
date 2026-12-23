import { Badge } from "@envoyos/tide-ui/badge"

export default function OnColor() {
  return (
    <div className="flex h-24 w-64 items-start justify-end rounded-2xl bg-[linear-gradient(135deg,#2e2d7a,#0b5db3)] p-4">
      <Badge tone="glass" dot="pulse">
        Live
      </Badge>
    </div>
  )
}
