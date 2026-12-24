import type { AccountId } from "@envoyos/tide-domain/Ids"
import { ScheduleDialog, type ScheduleDialogProps } from "@envoyos/tide-ui/tide/suggestions/schedule-dialog"

import { useScheduleSlots } from "../hooks/useScheduleSlots.ts"

export function ScheduleSuggestion(
  { account, ...props }: Omit<ScheduleDialogProps, "slots" | "shading"> & { readonly account: AccountId }
) {
  const { slots, shading } = useScheduleSlots(account)

  return <ScheduleDialog {...props} slots={slots} {...(shading ? { shading } : {})} />
}
