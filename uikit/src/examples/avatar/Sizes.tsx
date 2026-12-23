import { Avatar } from "@envoyos/tide-ui/avatar"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const SIZES = ["xs", "sm", "md", "lg", "xl"] as const

const IRIS = teamMember("iris_chen")

export default function Sizes() {
  return (
    <div className="flex flex-wrap items-end justify-center gap-3">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-3">
          <Avatar name={IRIS.name} src={avatar(IRIS.username)} size={size} />
          <span className="font-mono text-[11px] text-fg-subtle">{size}</span>
        </div>
      ))}
    </div>
  )
}
