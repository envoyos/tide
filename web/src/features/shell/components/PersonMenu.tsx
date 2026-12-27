/**
 * The person's trigger at the foot of the sidebar, with its menu loaded once the browser is idle.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { EllipsisIcon } from "@envoyos/tide-ui/icons"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useRef, useState } from "react"

import { currentUserAtom } from "../../../atoms/session.ts"
import { idle } from "../../../components/Deferred.tsx"
import { ProfileAvatar } from "../../../components/ProfileAvatar.tsx"
import { MenuStandIn } from "./MenuStandIn.tsx"

const TRIGGER =
  "h-12 w-full justify-start gap-3 rounded-full px-3 md:max-lg:w-12 md:max-lg:justify-center md:max-lg:px-0"

// The trigger draws on the first paint; its menu loads once the browser is idle, or when the trigger is pressed.
const PersonMenuContent = idle(
  () => import("./PersonMenuContent.tsx").then((module) => module.PersonMenuContent),
  ({ standIn, onPress, children }) => (
    <MenuStandIn standIn={standIn} size="icon-sm" className={TRIGGER} onPress={onPress}>
      {children}
    </MenuStandIn>
  )
)

/**
 * Shows the signed-in person's name and avatar at the foot of the sidebar. Its menu loads once the browser is idle, or
 * at once when the trigger is pressed. `onNavigate` runs when the menu goes to Settings.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function PersonMenu({ onNavigate }: { readonly onNavigate: (() => void) | undefined }) {
  const user = useAtomValue(currentUserAtom)
  const name = AsyncResult.isSuccess(user) ? user.value.user.name : "You"

  const standIn = useRef<HTMLButtonElement>(null)
  const [pressed, setPressed] = useState(false)

  return (
    <PersonMenuContent
      now={pressed}
      pressed={pressed}
      standIn={standIn}
      onPress={() => setPressed(true)}
      onNavigate={onNavigate}
      triggerClassName={TRIGGER}
    >
      <span aria-hidden="true" className="flex shrink-0">
        <ProfileAvatar name={name} size="sm" />
      </span>
      {/* The name is the visible text, so it always holds what the trigger shows (WCAG 2.5.3). */}
      <span className="grid min-w-0 text-start md:max-lg:sr-only">
        <span className="truncate">{name}</span>
        <span className="text-xs text-fg-muted">Owner workspace</span>
      </span>
      <span className="sr-only">, settings, appearance and sign out</span>
      <EllipsisIcon aria-hidden="true" className="ms-auto md:max-lg:hidden" />
    </PersonMenuContent>
  )
}
