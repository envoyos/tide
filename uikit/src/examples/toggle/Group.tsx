import { useState } from "react"

import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ItalicIcon,
  UnderlineIcon
} from "@envoyos/tide-ui/icons"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { ToggleGroup, ToggleGroupItem } from "@envoyos/tide-ui/toggle-group"

const ALIGN_CLASS = { left: "text-left", center: "text-center", right: "text-right" } as const

const isAlign = (value: string | undefined): value is keyof typeof ALIGN_CLASS =>
  value === "left" || value === "center" || value === "right"

export default function Group() {
  const [align, setAlign] = useState<Array<string>>(["left"])
  const [styles, setStyles] = useState<Array<string>>(["bold"])
  const current = align[0]

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup value={align} onValueChange={setAlign} deselectable={false} aria-label="Alignment">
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
        <ToggleGroup multiple value={styles} onValueChange={setStyles} aria-label="Text style">
          <ToggleGroupItem value="bold" aria-label="Bold">
            <BoldIcon aria-hidden="true" />
          </ToggleGroupItem>
          <ToggleGroupItem value="italic" aria-label="Italic">
            <ItalicIcon aria-hidden="true" />
          </ToggleGroupItem>
          <ToggleGroupItem value="underline" aria-label="Underline">
            <UnderlineIcon aria-hidden="true" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <p
        className={cn(
          "rounded-lg bg-bg-2 px-4 py-3 text-[15px] leading-[22px] text-fg shadow-hairline",
          isAlign(current) ? ALIGN_CLASS[current] : undefined,
          styles.includes("bold") && "font-semibold",
          styles.includes("italic") && "italic",
          styles.includes("underline") && "underline underline-offset-4"
        )}
      >
        The launch moves to Thursday so the team can finish the onboarding emails.
      </p>
    </div>
  )
}
