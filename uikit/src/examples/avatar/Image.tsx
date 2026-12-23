import { Avatar } from "@envoyos/tide-ui/avatar"

import { missingImage } from "../../docs/samples/pictures.ts"
import { avatar, teamMember } from "../../docs/samples/team.ts"

const GUILLERMO = teamMember("rauchg")

export default function Image() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-3">
        <Avatar name={GUILLERMO.name} src={avatar(GUILLERMO.username)} />
        <span className="font-mono text-[11px] text-fg-subtle">loaded</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name={GUILLERMO.name} src={missingImage("missing-portrait.png")} />
        <span className="font-mono text-[11px] text-fg-subtle">failed</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name={GUILLERMO.name} src={avatar(GUILLERMO.username)} shape="square" />
        <span className="font-mono text-[11px] text-fg-subtle">square</span>
      </div>
    </div>
  )
}
