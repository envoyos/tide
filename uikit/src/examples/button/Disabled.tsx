import { Button } from "@envoyos/tide-ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"

const VARIANTS = [
  "primary",
  "secondary",
  "soft",
  "outline",
  "ghost",
  "accent",
  "danger",
  "danger-soft",
  "link"
] as const

/** Stays focusable and hoverable so its tooltip can say why it is disabled. */
const DISABLED_TRIGGER = <Button disabled focusableWhenDisabled />

export default function Disabled() {
  return (
    <>
      {VARIANTS.map((variant) => (
        <Button key={variant} variant={variant} disabled>
          {variant}
        </Button>
      ))}
      <Tooltip>
        <TooltipTrigger render={DISABLED_TRIGGER}>Deploy</TooltipTrigger>
        <TooltipContent>Add a title to deploy</TooltipContent>
      </Tooltip>
    </>
  )
}
