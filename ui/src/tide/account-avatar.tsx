import type { AccountId } from "@envoyos/tide-domain/Ids"

import { Avatar } from "../avatar.tsx"
import { avatarSource } from "./post/media-sources.ts"

/**
 * One of the user's X accounts, as components show it: its handle, its colour, and from its captured X profile its
 * image, display name and check, when captured.
 */
export interface AccountRef {
  readonly id: AccountId
  readonly handle: string
  readonly colour: string
  readonly avatarUrl: string | null
  /** The display name on X; the handle stands in until a capture shows it. */
  readonly name?: string | null
  /** X Premium's check on the account. */
  readonly verified?: boolean
}

const PIXELS = { xs: 20, sm: 28, md: 36, lg: 48 } as const

/** An account's profile image, its colour behind the initial until the image loads. */
export function AccountAvatar({
  account,
  size = "sm",
  className
}: {
  readonly account: AccountRef
  readonly size?: keyof typeof PIXELS
  readonly className?: string
}) {
  return (
    <Avatar
      name={account.handle}
      color={account.colour}
      size={size}
      {...(account.avatarUrl === null ? {} : { src: avatarSource(account.avatarUrl, PIXELS[size]) })}
      {...(className === undefined ? {} : { className })}
    />
  )
}
