import type { XUser } from "@envoyos/tide-domain/x/XUser"
import { type ComponentType, createContext, type ReactNode } from "react"

/** Who a mentioned handle is, as far as tide knows: still reading, a captured person, or someone it hasn't seen. */
export type MentionPerson =
  | { readonly _tag: "Loading" }
  | { readonly _tag: "Known"; readonly user: XUser }
  | { readonly _tag: "Unknown" }

/** How the app finds the people mentions name, given to every post's text through `MentionPeopleProvider`. */
export interface MentionPeople {
  /** Reads who `handle` is (mounted only while its card is open) and renders `children` with it. */
  readonly Lookup: ComponentType<{
    readonly handle: string
    readonly children: (person: MentionPerson) => ReactNode
  }>
  /** A link to the person's page in tide. */
  readonly PersonLink: ComponentType<{
    readonly handle: string
    readonly className?: string
    readonly children: ReactNode
  }>
}

export const MentionPeopleContext = createContext<MentionPeople | null>(null)

/** Lets mentions in post text show who they name. Without it, a mention's card has only the handle and X. */
export function MentionPeopleProvider(
  { people, children }: { readonly people: MentionPeople; readonly children: ReactNode }
) {
  return <MentionPeopleContext value={people}>{children}</MentionPeopleContext>
}
