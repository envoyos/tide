import { useState } from "react"

import { cn } from "@envoyos/tide-ui/lib/cn"
import { Toggle, ToggleGroup, ToggleIcon } from "@envoyos/tide-ui/toggle"
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ItalicIcon, UnderlineIcon } from "lucide-react"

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
          <Toggle value="left" aria-label="Align left">
            <ToggleIcon>
              <AlignLeftIcon />
            </ToggleIcon>
          </Toggle>
          <Toggle value="center" aria-label="Align center">
            <ToggleIcon>
              <AlignCenterIcon />
            </ToggleIcon>
          </Toggle>
          <Toggle value="right" aria-label="Align right">
            <ToggleIcon>
              <AlignRightIcon />
            </ToggleIcon>
          </Toggle>
        </ToggleGroup>
        <ToggleGroup multiple value={styles} onValueChange={setStyles} aria-label="Text style">
          <Toggle value="bold" aria-label="Bold">
            <ToggleIcon>
              <BoldIcon />
            </ToggleIcon>
          </Toggle>
          <Toggle value="italic" aria-label="Italic">
            <ToggleIcon>
              <ItalicIcon />
            </ToggleIcon>
          </Toggle>
          <Toggle value="underline" aria-label="Underline">
            <ToggleIcon>
              <UnderlineIcon />
            </ToggleIcon>
          </Toggle>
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
