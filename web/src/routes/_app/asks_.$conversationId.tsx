import { ConversationId } from "@envoyos/tide-domain/Ids"
import { createFileRoute, notFound } from "@tanstack/react-router"
import * as Schema from "effect/Schema"
import { accountsAtom } from "../../atoms/accounts.ts"
import { ConversationScreen } from "../../features/ask/screens/ConversationScreen.tsx"
import { preload } from "../../lib/atomRegistry.ts"
import { pageTitle } from "../../lib/documentHead.ts"
import { appName } from "../../lib/identity.ts"

const isConversationId = Schema.is(ConversationId)

export const Route = createFileRoute("/_app/asks_/$conversationId")({
  params: {
    parse: ({ conversationId }) => {
      if (!isConversationId(conversationId)) throw notFound()
      return { conversationId }
    },
    stringify: ({ conversationId }) => ({ conversationId })
  },
  head: () => ({ meta: [{ title: pageTitle(`Ask ${appName}`) }] }),
  loader: () => preload([accountsAtom]),
  component: ConversationRoute
})

function ConversationRoute() {
  const { conversationId } = Route.useParams()
  return <ConversationScreen key={conversationId} id={conversationId} />
}
