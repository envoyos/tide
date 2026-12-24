import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, preferencesReactivityKey, sessionReactivityKey } from "../lib/api/reactivity.ts"
import { duringRefresh, take } from "../lib/launch.ts"

/** Who is signed in; fails with `Unauthenticated` when nobody is (signed out, expired, or signed out elsewhere). */
export const currentUserAtom = TideApiClient.runtime.atom((get) => {
  const initial = take(get.registry, "current")

  return initial === undefined ? TideApiClient.use((client) => client.session.current()) : Effect.succeed(initial)
}).pipe(
  TideApiClient.runtime.factory.withReactivity([sessionReactivityKey, liveReactivityKey]),
  Atom.map(duringRefresh)
)

export const preferencesAtom = TideApiClient.runtime.atom((get) => {
  const initial = take(get.registry, "preferences")

  return initial === undefined ? TideApiClient.use((client) => client.me.preferences()) : Effect.succeed(initial)
}).pipe(
  TideApiClient.runtime.factory.withReactivity([preferencesReactivityKey, liveReactivityKey]),
  Atom.map(duringRefresh)
)

export const savePreferenceAtom = TideApiClient.mutation("me", "setPreference")

export const profilePhotoAtom = TideApiClient.query("me", "photo", { reactivityKeys: [sessionReactivityKey] })
