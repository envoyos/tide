/**
 * The schedule dialog with an account's best times.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { ScheduleDialog, type ScheduleDialogProps } from "@envoyos/tide-ui/tide/suggestions/schedule-dialog"

import { useScheduleSlots } from "../hooks/useScheduleSlots.ts"

/**
 * Shows the schedule dialog with `account`'s best slots and their shading; every other prop goes to the dialog.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ScheduleSuggestion(
  { account, ...props }: Omit<ScheduleDialogProps, "slots" | "shading"> & { readonly account: AccountId }
) {
  const { slots, shading } = useScheduleSlots(account)

  return <ScheduleDialog {...props} slots={slots} {...(shading ? { shading } : {})} />
}
