/**
 * Links to a post's and a person's page, for components that take a `link` element.
 * @stability unstable
 * @since 0.0.1
 */
import { Link } from "@tanstack/react-router"
import { useMemo } from "react"

/**
 * Links to a post's page in the library. Components that open a post take it as their `link`, so it can carry their own
 * props (a class, a label); with no children it renders theirs.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export function PostLink({ postId, ...props }: { readonly postId: string } & Record<string, unknown>) {
  const params = useMemo(() => ({ postId }), [postId])
  return <Link {...props} to="/library/$postId" params={params} />
}

/**
 * Links to a person's page, as `PostLink` does for a post.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export function PersonLink({ handle, ...props }: { readonly handle: string } & Record<string, unknown>) {
  const params = useMemo(() => ({ handle }), [handle])
  return <Link {...props} to="/people/$handle" params={params} />
}

/**
 * Builds the `link` that opens a post in the library, or nothing without a post.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function usePostLink(postId: string | undefined) {
  return useMemo(() => postId === undefined ? undefined : <PostLink postId={postId} />, [postId])
}

/**
 * Builds the `link` that opens a person's page.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function usePersonLink(handle: string) {
  return useMemo(() => <PersonLink handle={handle} />, [handle])
}
