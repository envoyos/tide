/**
 * The page for one saved post in the Library, with its memory.
 * @stability unstable
 * @since 0.0.1
 */
import { XPostId } from "@envoyos/tide-domain/Ids"
import { createFileRoute } from "@tanstack/react-router"
import * as Schema from "effect/Schema"
import { useMemo } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { postAtom } from "../../../features/library/atoms/library.ts"
import { PostMissing, PostScreen } from "../../../features/library/screens/PostScreen.tsx"
import { MemorySection } from "../../../features/memory/components/MemorySection.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

const isPostId = Schema.is(XPostId)

/**
 * Shows one Library post with its memory. An identifier that isn't a post ID shows the missing-post screen and loads
 * nothing; otherwise the post and the accounts load before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/library/$postId")({
  head: () => ({ meta: [{ title: pageTitle("Post") }] }),
  loader: ({ context, params }) =>
    isPostId(params.postId) ? preload(context, [postAtom(params.postId), accountsAtom]) : undefined,
  component: PostRoute
})

// The post's memory comes from the memory feature: the route composes it into the post's page.
function PostRoute() {
  const { postId } = Route.useParams()
  const memory = useMemo(
    () => isPostId(postId) ? <MemorySection scope="post" postId={postId} /> : undefined,
    [postId]
  )

  return isPostId(postId) ? <PostScreen id={postId} memory={memory} /> : <PostMissing />
}
