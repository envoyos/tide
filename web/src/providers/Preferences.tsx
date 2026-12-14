/**
 * Keep Tide's display choices in its own database, scoped to this grant.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomSet, useAtomValue } from "@effect/atom-react/Hooks"
import { PreferenceContext } from "@envoyos/react/Preferences"
import { bindTheme } from "@envoyos/tide-ui/theme"
import { toast } from "@envoyos/tide-ui/toast"
import { Exit, type Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { type ReactNode, useCallback, useEffect, useMemo } from "react"

import { preferencesAtom, savePreferenceAtom } from "../atoms/session.ts"

/**
 * Reload display settings on reconnect. Changes persist only for this owner.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Preferences({ children }: { children: ReactNode }) {
  const result = useAtomValue(preferencesAtom)
  const save = useAtomSet(savePreferenceAtom, { mode: "promiseExit" })
  const set = useCallback((key: string, value: Schema.Json) => {
    void save({ payload: { key, value }, reactivityKeys: ["preferences"] }).then((exit) => {
      if (Exit.isFailure(exit)) toast.error({ title: "Couldn't save display settings" })
    })
  }, [save])

  const store = useMemo(() => ({ values: AsyncResult.isSuccess(result) ? result.value : {}, set }), [result, set])

  useEffect(() => {
    const { accent, theme } = store.values
    document.documentElement.dataset.accent = typeof accent === "string" ? accent : "blue"

    return bindTheme(typeof theme === "string" ? theme : "system", (value) => set("theme", value))
  }, [set, store])

  return <PreferenceContext value={store}>{children}</PreferenceContext>
}
