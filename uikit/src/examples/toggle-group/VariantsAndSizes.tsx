import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from "@envoyos/tide-ui/icons"
import { ToggleGroup, ToggleGroupItem } from "@envoyos/tide-ui/toggle-group"

const VARIANTS = ["ghost", "outline", "solid"] as const
const SIZES = ["sm", "md", "lg"] as const
const LEFT = ["left"]

export default function VariantsAndSizes() {
  return (
    // One row per size, so the labels line up although outline bars are shorter than wells.
    <div className="grid grid-cols-1 items-end justify-items-center gap-x-6 gap-y-5 sm:grid-cols-3">
      {SIZES.flatMap((size) =>
        VARIANTS.map((variant) => (
          <div key={`${variant}-${size}`} className="flex flex-col items-center gap-3">
            <div className="flex min-h-12 items-center justify-center">
              <ToggleGroup variant={variant} size={size} defaultValue={LEFT} aria-label="Alignment">
                <ToggleGroupItem value="left" aria-label="Align left">
                  <AlignLeftIcon aria-hidden="true" />
                </ToggleGroupItem>
                <ToggleGroupItem value="center" aria-label="Align center">
                  <AlignCenterIcon aria-hidden="true" />
                </ToggleGroupItem>
                <ToggleGroupItem value="right" aria-label="Align right">
                  <AlignRightIcon aria-hidden="true" />
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            <span className="font-mono text-[11px] text-fg-subtle">{variant}, {size}</span>
          </div>
        ))
      )}
    </div>
  )
}
