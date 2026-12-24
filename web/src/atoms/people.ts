// A person tide captured, read by their page and by the cards of mentions in posts.
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, peopleReactivityKey } from "../lib/api/reactivity.ts"

/** A person in full: profile, about, follower history, their standing with each account and the owner, changes. */
export const personAtom = Atom.family((handle: string) =>
  TideApiClient.query("people", "person", {
    params: { handle },
    reactivityKeys: [peopleReactivityKey, liveReactivityKey]
  })
)
