import { liveReactivityKey, sessionReactivityKey, TideApiClient } from "../lib/api/client.ts"

/** Who is signed in; fails with `Unauthenticated` when nobody is (signed out, expired, or signed out elsewhere). */
export const currentUserAtom = TideApiClient.query("session", "current", {
  reactivityKeys: [sessionReactivityKey, liveReactivityKey]
})

export const preferencesAtom = TideApiClient.query("me", "preferences", {
  reactivityKeys: ["preferences", liveReactivityKey]
})

export const savePreferenceAtom = TideApiClient.mutation("me", "setPreference")

export const profilePhotoAtom = TideApiClient.query("me", "photo", { reactivityKeys: [sessionReactivityKey] })
