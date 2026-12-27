/**
 * One line on how a person and an account answer each other.
 * @stability unstable
 * @since 0.0.1
 */
import { type PersonStats, reciprocityLine } from "@envoyos/tide-domain/people/PeopleStats"
import { ArrowLeftRightIcon } from "@envoyos/tide-ui/icons"

/**
 * Shows how a person and one account answered each other over 30 days, such as "You replied 8 times, they replied twice
 * in 30 days."
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Reciprocity({ stats }: { readonly stats: PersonStats }) {
  return (
    <p className="flex items-start gap-1.5 text-[13px] leading-[18px] text-fg-muted">
      <ArrowLeftRightIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      <span className="text-pretty">{reciprocityLine(stats)} in 30 days.</span>
    </p>
  )
}
