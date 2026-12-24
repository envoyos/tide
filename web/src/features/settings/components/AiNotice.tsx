/**
 * A notice that says why an AI action can't run, shown before the person tries it.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { ModelsStatus } from "@envoyos/tide-domain/api/ModelsApi"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { Link } from "@tanstack/react-router"
import * as AsyncResult from "effect/reactivity/AsyncResult"

import { modelsStatusAtom } from "../../../atoms/models.ts"

/**
 * Why an AI action can't run now, in one line above it, with the way to Settings, AI: shown before anything is asked
 * rather than after a request fails. Nothing while the models' status loads, fails or allows the action.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AiNotice({ reason, className }: {
  readonly reason: (status: ModelsStatus) => string | null
  readonly className?: string
}) {
  const status = useAtomValue(modelsStatusAtom)
  const message = AsyncResult.isSuccess(status) ? reason(status.value) : null
  if (message === null) return null

  return (
    <output
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[10px] bg-bg-2 px-4 py-3 text-[14px] text-fg-muted",
        className
      )}
    >
      <span className="text-pretty">{message}</span>
      <Link to="/settings/ai" className="rounded-sm font-medium text-accent-700 focus-ring hover:underline">
        AI settings
      </Link>
    </output>
  )
}
