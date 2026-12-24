import { useAtomValue } from "@effect/atom-react/Hooks"
import type { ConversationId } from "@envoyos/tide-domain/Ids"
import { cn } from "@envoyos/tide-ui/lib/cn"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useMemo } from "react"
import { accountsAtom } from "../../../atoms/accounts.ts"
import { PAGE_WIDTH } from "../../../components/layout/Page.tsx"
import { AskConversation } from "../components/AskConversation.tsx"

const EMPTY: ReadonlyArray<never> = []

export function ConversationScreen({ id }: { readonly id: ConversationId }) {
  const opening = useMemo(() => ({ _tag: "Past", id } as const), [id])
  const accounts = useAtomValue(accountsAtom)
  return (
    <section
      className={cn(
        PAGE_WIDTH.column,
        "flex h-[calc(100dvh-env(safe-area-inset-top))] flex-col max-md:h-[calc(100dvh-env(safe-area-inset-top)-3.5rem-env(safe-area-inset-bottom))]"
      )}
    >
      <AskConversation
        page
        opening={opening}
        accounts={AsyncResult.isSuccess(accounts) ? accounts.value : EMPTY}
        defaultAccount={null}
      />
    </section>
  )
}
