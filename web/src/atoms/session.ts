/**
 * The signed-in user: who they are, their display preferences and their profile photo.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, preferencesReactivityKey, sessionReactivityKey } from "../lib/api/reactivity.ts"
import { duringRefresh, take } from "../lib/session/launch.ts"

/**
 * Who is signed in; fails with `Unauthenticated` when nobody is (signed out, expired, or signed out elsewhere). The
 * first read takes the value the launch summary carried; later reads ask Tide.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const currentUserAtom = TideApiClient.runtime.atom((get) => {
  const initial = take(get.registry, "current")

  return initial === undefined ? TideApiClient.use((client) => client.session.current()) : Effect.succeed(initial)
}).pipe(
  TideApiClient.runtime.factory.withReactivity([sessionReactivityKey, liveReactivityKey]),
  Atom.map(duringRefresh)
)

/**
 * The owner's display preferences, as Tide stores them for this grant. The first read takes the value the launch
 * summary carried; later reads ask Tide.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const preferencesAtom = TideApiClient.runtime.atom((get) => {
  const initial = take(get.registry, "preferences")

  return initial === undefined ? TideApiClient.use((client) => client.me.preferences()) : Effect.succeed(initial)
}).pipe(
  TideApiClient.runtime.factory.withReactivity([preferencesReactivityKey, liveReactivityKey]),
  Atom.map(duringRefresh)
)

/**
 * Saves one display preference. Pass `preferencesReactivityKey` so the preferences read again.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const savePreferenceAtom = TideApiClient.mutation("me", "setPreference")

/**
 * The signed-in user's profile photo; its `image` is `null` when they have none.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const profilePhotoAtom = TideApiClient.query("me", "photo", { reactivityKeys: [sessionReactivityKey] })
