/**
 * Keep Tide's display choices in its own database, scoped to this grant, and format every screen on the owner's zone
 * and clock.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomSet, useAtomValue } from "@effect/atom-react/Hooks"
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { PreferenceContext } from "@envoyos/react/Preferences"
import { DEFAULT_CLOCK } from "@envoyos/tide-domain/time/Clock"
import { Preference } from "@envoyos/tide-domain/users/Preferences"
import { FormatProvider } from "@envoyos/tide-ui/format-provider"
import { bindTheme, showAccent } from "@envoyos/tide-ui/theme"
import { toast } from "@envoyos/tide-ui/toast"
import { Exit, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { type ReactNode, use, useCallback, useEffect, useMemo, useRef } from "react"

import { accountScopeAtom } from "../atoms/accounts.ts"
import { preferencesAtom, savePreferenceAtom } from "../atoms/session.ts"
import { settingsAtom } from "../atoms/settings.ts"
import { preferencesReactivityKey } from "../lib/api/reactivity.ts"

const decodePreference = Schema.decodeUnknownExit(Preference)

/**
 * Reload display settings on reconnect. Changes persist only for this owner. Times and dates below read the owner's
 * time zone and clock (24-hour until they pick 12-hour).
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Preferences({ children }: { children: ReactNode }) {
  const registry = use(RegistryContext)
  const result = useAtomValue(preferencesAtom)
  const settings = useAtomValue(settingsAtom)
  const save = useAtomSet(savePreferenceAtom, { mode: "promiseExit" })
  const pending = useRef(Promise.resolve())

  const set = useCallback((key: string, value: Schema.Json) => {
    // The shared controls hand any key and JSON: a value that isn't the key's type is never sent.
    const preference = decodePreference({ key, value })
    if (Exit.isFailure(preference)) {
      toast.error({ title: "Couldn't save display settings" })
      return
    }

    // Serialize rapid changes so the last account selection survives out-of-order replies.
    pending.current = pending.current
      .then(() => save({ payload: preference.value, reactivityKeys: [preferencesReactivityKey] }))
      .then((exit) => {
        if (Exit.isFailure(exit)) toast.error({ title: "Couldn't save display settings" })
      })
  }, [save])

  useEffect(() => registry.subscribe(accountScopeAtom, (ids) => set("accounts.selected", [...ids])), [registry, set])

  const store = useMemo(() => ({ values: AsyncResult.isSuccess(result) ? result.value : {}, set }), [result, set])

  // Until the account's choices are read, the page keeps the theme and accent the last visit cached.
  const loaded = AsyncResult.isSuccess(result)

  useEffect(() => {
    if (!loaded) return
    showAccent(store.values.accent ?? "blue")

    return bindTheme(store.values.theme ?? "system", (value) => set("theme", value))
  }, [loaded, set, store])

  const format = useMemo(() => ({
    timeZone: AsyncResult.isSuccess(settings) ? settings.value.timeZone : undefined,
    hourCycle: store.values.clock ?? DEFAULT_CLOCK
  }), [settings, store.values.clock])

  return (
    <PreferenceContext value={store}>
      <FormatProvider settings={format}>{children}</FormatProvider>
    </PreferenceContext>
  )
}
