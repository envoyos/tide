/**
 * The page for one person, with their memory.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { XHandle } from "@envoyos/tide-domain/accounts/Account"
import { createFileRoute, notFound } from "@tanstack/react-router"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Schema from "effect/Schema"
import { useMemo } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { personAtom } from "../../../atoms/people.ts"
import { MemorySection } from "../../../features/memory/components/MemorySection.tsx"
import { PeopleSearch } from "../../../features/people/model/lists.ts"
import { PersonScreen } from "../../../features/people/screens/PersonScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

const isHandle = Schema.is(XHandle)

/**
 * Shows one person by X handle. A value that isn't a handle shows the not-found screen. Loads the person and the
 * accounts before showing; the memory section appears once the person's X user ID is known.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/people/$handle")({
  params: {
    parse: ({ handle }) => {
      if (!isHandle(handle)) throw notFound()

      return { handle }
    },
    stringify: ({ handle }) => ({ handle })
  },
  validateSearch: Schema.toStandardSchemaV1(PeopleSearch),
  head: () => ({ meta: [{ title: pageTitle("Person") }] }),
  loader: ({ context, params }) => preload(context, [personAtom(params.handle), accountsAtom]),
  component: PersonRoute
})

// The person's memory comes from the memory feature: the route composes it into the person's page.
function PersonRoute() {
  const search = Route.useSearch()
  const { handle } = Route.useParams()
  const detail = useAtomValue(personAtom(handle))
  const xUserId = AsyncResult.isSuccess(detail) ? detail.value.profile.id : null
  const memory = useMemo(
    () => xUserId === null ? undefined : <MemorySection scope="person" xUserId={xUserId} />,
    [xUserId]
  )

  return <PersonScreen search={search} handle={handle} memory={memory} />
}
