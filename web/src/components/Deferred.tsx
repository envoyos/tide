import { type ComponentType, lazy, Suspense, useMemo, useState } from "react"

/** Keep the shell and its editors mounted while a feature downloads or retries. */
export function deferred<P extends object>(load: () => Promise<ComponentType<P>>) {
  return function Deferred(props: P) {
    const [attempt, retry] = useState(0)
    const Feature = useMemo(() => lazy(async () => {
      const component = await load().catch(() => undefined)
      if (component) return { default: component }
      return {
        default: () => (
          <div role="alert" className="fixed inset-x-4 top-4 z-50 rounded-xl bg-bg p-4 text-fg shadow-lg">
            Couldn't load this feature.{" "}
            <button type="button" className="underline" onClick={() => retry(attempt + 1)}>Try again</button>
          </div>
        )
      }
    }), [attempt])
    return (
      <Suspense fallback={<span className="sr-only" role="status">Loading…</span>}>
        <Feature {...props} />
      </Suspense>
    )
  }
}
