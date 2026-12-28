import { StarIcon } from "@envoyos/tide-ui/icons"
import { Toggle, ToggleIcon } from "@envoyos/tide-ui/toggle"

const SIZES = ["sm", "md", "lg"] as const

export default function IconOnly() {
  return (
    <>
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-3">
          <div className="flex min-h-12 items-center justify-center">
            <Toggle size={size} defaultPressed={size === "md"} aria-label="Favorite">
              <ToggleIcon>
                <StarIcon />
              </ToggleIcon>
            </Toggle>
          </div>
          <span className="font-mono text-[11px] text-fg-subtle">{size}</span>
        </div>
      ))}
    </>
  )
}
