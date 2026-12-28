import { HeartIcon, PinIcon, StarIcon } from "@envoyos/tide-ui/icons"
import { Toggle, ToggleIcon } from "@envoyos/tide-ui/toggle"

export default function Variants() {
  return (
    <>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle defaultPressed>
            <ToggleIcon>
              <StarIcon />
            </ToggleIcon>
            Favorite
          </Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">ghost</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle variant="outline" defaultPressed>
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
          <Toggle variant="solid" defaultPressed>
            Live only
          </Toggle>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">solid</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <Toggle variant="fill" tone="danger" defaultPressed>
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
