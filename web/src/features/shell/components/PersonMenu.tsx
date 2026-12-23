import { useAtomValue } from "@effect/atom-react/Hooks"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { EllipsisIcon } from "lucide-react"
import { useRef, useState } from "react"
import { currentUserAtom } from "../../../atoms/session.ts"
import { idle } from "../../../components/Deferred.tsx"
import { ProfileAvatar } from "../../../components/ProfileAvatar.tsx"
import { MenuStandIn } from "./MenuStandIn.tsx"

const TRIGGER =
  "h-12 w-full justify-start gap-3 rounded-full px-3 md:max-lg:w-12 md:max-lg:justify-center md:max-lg:px-0"

// The trigger draws on the first paint; its menu loads once the browser is idle, or when the trigger is pressed.
const PersonMenuContent = idle(
  async () => (await import("./PersonMenuContent.tsx")).PersonMenuContent,
  ({ standIn, label, onPress, children }) => (
    <MenuStandIn standIn={standIn} size="icon-sm" label={label} className={TRIGGER} onPress={onPress}>
      {children}
    </MenuStandIn>
  )
)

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
      label={`${name}, owner workspace: settings, appearance and sign out`}
      triggerClassName={TRIGGER}
    >
      <ProfileAvatar name={name} size="sm" />
      <span className="grid min-w-0 text-start md:max-lg:hidden">
        <span className="truncate">{name}</span>
        <span className="text-xs text-fg-muted">Owner workspace</span>
      </span>
      <EllipsisIcon aria-hidden="true" className="ms-auto md:max-lg:hidden" />
    </PersonMenuContent>
  )
}
