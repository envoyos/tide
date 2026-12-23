// Account inputs for tests.
import { type AccountInput, Handle } from "@envoyos/tide-domain/accounts/Account"

/** An account under `handle`, with a colour; its role is left to the default. */
export const accountInput = (handle: string): AccountInput => ({ handle: Handle.make(handle), colour: "#3b82f6" })
