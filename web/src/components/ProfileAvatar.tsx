/**
 * The signed-in user's avatar.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { Avatar } from "@envoyos/tide-ui/avatar"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Schema from "effect/Schema"
import { useMemo } from "react"

import { profilePhotoAtom } from "../atoms/session.ts"

/**
 * Shows the signed-in user's profile photo, or initials from `name` while it loads or when they have none.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ProfileAvatar({ name, size }: { readonly name: string; readonly size: "sm" | "xl" }) {
  const result = useAtomValue(profilePhotoAtom)
  const image = AsyncResult.isSuccess(result) ? result.value.image : null
  const src = useMemo(
    () =>
      image === null ? undefined : `data:image/jpeg;base64,${Schema.encodeSync(Schema.Uint8ArrayFromBase64)(image)}`,
    [image]
  )

  return <Avatar name={name} size={size} {...(src ? { src } : {})} />
}
