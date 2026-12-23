/** Example accounts for the product pages: invented handles, each with its colour. */
import { Account, Handle } from "@envoyos/tide-domain/accounts/Account"
import { AccountId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import type { AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import * as DateTime from "effect/DateTime"

import { portrait } from "./pictures.ts"

const USER = UserId.make("user_01jf8zq3m27ab8c4d5e6f7g8h9")

const account = (id: string, handle: string, colour: string, verified: boolean) =>
  new Account({
    id: AccountId.make(`account_01jf8zq3m27ab8c4d5e6f7g8h${id}`),
    userId: USER,
    xUserId: XUserId.make(`98${id}`),
    handle: Handle.make(handle),
    colour,
    role: "main",
    verifiedAt: verified ? DateTime.makeUnsafe("2026-11-02T10:00:00Z") : null,
    createdAt: DateTime.makeUnsafe("2026-11-01T10:00:00Z"),
    archivedAt: null
  })

const PERSONAL = account("1", "morgan_demo", "#2f6fed", true)
const PRODUCT = account("2", "namera_app", "#7c3aed", true)
const COMMUNITY = account("3", "bluechip_club", "#0b7a52", false)

const AVATARS: Readonly<Record<string, string | null>> = {
  [PERSONAL.id]: portrait("1005"),
  [PRODUCT.id]: portrait("1062"),
  [COMMUNITY.id]: null
}

const NAMES: Readonly<Record<string, string>> = {
  [PERSONAL.id]: "Morgan",
  [PRODUCT.id]: "Namera"
}

const ref = (value: Account): AccountRef => ({
  id: value.id,
  handle: value.handle,
  colour: value.colour,
  avatarUrl: AVATARS[value.id] ?? null,
  name: NAMES[value.id] ?? null,
  verified: value.id === PERSONAL.id
})

export const ACCOUNTS = [PERSONAL, PRODUCT, COMMUNITY] as const
export const PERSONAL_REF = ref(PERSONAL)
export const PRODUCT_REF = ref(PRODUCT)
export const REFS = [PERSONAL_REF, PRODUCT_REF, ref(COMMUNITY)] as const
