/**
 * The page for one Ask conversation.
 * @stability unstable
 * @since 0.0.1
 */
import { ConversationId } from "@envoyos/tide-domain/Ids"
import { createFileRoute, notFound } from "@tanstack/react-router"
import * as Schema from "effect/Schema"

import { accountsAtom } from "../../atoms/accounts.ts"
import { ConversationScreen } from "../../features/ask/screens/ConversationScreen.tsx"
import { pageTitle } from "../../lib/documentHead.ts"
import { preload } from "../../lib/preload.ts"
import { appName } from "../../lib/session/identity.ts"

const isConversationId = Schema.is(ConversationId)

/**
 * Opens one Ask conversation. An identifier that isn't a conversation ID shows the not-found screen. Loads the accounts
 * before showing, and remounts the screen when the conversation changes.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/asks_/$conversationId")({
  params: {
    parse: ({ conversationId }) => {
      if (!isConversationId(conversationId)) throw notFound()

      return { conversationId }
    },
    stringify: ({ conversationId }) => ({ conversationId })
  },
  head: () => ({ meta: [{ title: pageTitle(`Ask ${appName}`) }] }),
  loader: ({ context }) => preload(context, [accountsAtom]),
  component: ConversationRoute
})

function ConversationRoute() {
  const { conversationId } = Route.useParams()

  return <ConversationScreen key={conversationId} id={conversationId} />
}
