import { Avatar } from "@envoyos/tide-ui/avatar"

import { missingImage } from "../../docs/samples/pictures.ts"
import { avatar, teamMember } from "../../docs/samples/team.ts"

const GABRIEL = teamMember("gabe_stone")

export default function Image() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-3">
        <Avatar name={GABRIEL.name} src={avatar(GABRIEL.username)} />
        <span className="font-mono text-[11px] text-fg-subtle">loaded</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name={GABRIEL.name} src={missingImage("missing-portrait.png")} />
        <span className="font-mono text-[11px] text-fg-subtle">failed</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <Avatar name={GABRIEL.name} src={avatar(GABRIEL.username)} shape="square" />
        <span className="font-mono text-[11px] text-fg-subtle">square</span>
      </div>
    </div>
  )
}
