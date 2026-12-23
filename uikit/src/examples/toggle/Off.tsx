import { Toggle, ToggleIcon } from "@envoyos/tide-ui/toggle"
import { HeartIcon, PinIcon, StarIcon } from "lucide-react"

export default function Off() {
  return (
    <>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle>
            <ToggleIcon>
              <StarIcon />
            </ToggleIcon>
            Favourite
          </Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">ghost</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle variant="outline">
            <ToggleIcon>
              <PinIcon />
            </ToggleIcon>
            Pinned
          </Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">outline</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle variant="solid">Live only</Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">solid</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle variant="fill" tone="danger">
            <ToggleIcon>
              <HeartIcon />
            </ToggleIcon>
            Liked
          </Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">fill</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle variant="outline" disabled defaultPressed>
            Locked
          </Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">disabled on</span>
      </div>
    </>
  )
}
