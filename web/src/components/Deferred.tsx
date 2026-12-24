/**
 * Code splitting for the shell: features that download on demand or once the browser is first idle, with a way to try
 * again when a download fails.
 * @stability unstable
 * @since 0.0.1
 */
import {
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore
} from "react"

function LoadFailure({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <div role="alert" className="fixed inset-x-4 top-4 z-50 rounded-xl bg-bg p-4 text-fg shadow-lg">
      Couldn't load this feature. <button type="button" className="underline" onClick={onRetry}>Try again</button>
    </div>
  )
}

/**
 * Wraps a feature that downloads on first render, keeping the shell and its editors mounted while it downloads or
 * retries. A failed download shows an alert with Try again.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export function deferred<P extends object>(load: () => Promise<ComponentType<P>>) {
  return function Deferred(props: P) {
    const [attempt, retry] = useState(0)

    const Feature = useMemo(() =>
      lazy(() =>
        load().then(
          (component) => ({ default: component }),
          () => ({ default: () => <LoadFailure onRetry={() => retry(attempt + 1)} /> })
        )
      ), [attempt])

    return (
      <Suspense fallback={<span className="sr-only" role="status">Loading…</span>}>
        <Feature {...props} />
      </Suspense>
    )
  }
}

let idleReached = false
let idleScheduled = false
const idleListeners = new Set<() => void>()

const reachIdle = () => {
  idleReached = true
  for (const notify of idleListeners) notify()
  idleListeners.clear()
}

// One wait for the whole page, so the first screen paints and starts its requests before anything idle downloads.
const subscribeIdle = (notify: () => void) => {
  if (idleReached) return () => {}

  idleListeners.add(notify)
  if (!idleScheduled) {
    idleScheduled = true
    // Safari has no requestIdleCallback.
    if (typeof requestIdleCallback === "function") requestIdleCallback(reachIdle, { timeout: 2000 })
    else setTimeout(reachIdle, 300)
  }

  return () => idleListeners.delete(notify)
}

const isIdle = () => idleReached

/**
 * Mounts a piece the first screen never needs (a closed sheet, the toasts, shortcuts, a menu) once the browser is first
 * idle, so it downloads after the first paint and is ready before anyone reaches for it. `now` loads it at once, and
 * keeps it, for a piece someone opened before then. Until it loads, `standIn` draws what the first paint shows of it,
 * or nothing; the stand-in stays in place while the download runs, so a pressed or focused stand-in is not redrawn.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export function idle<P extends object>(
  load: () => Promise<ComponentType<P>>,
  standIn: (props: P) => ReactNode = () => null
) {
  let loaded: ComponentType<P> | undefined

  return function Idle(props: P & { readonly now?: boolean }) {
    const reached = useSyncExternalStore(subscribeIdle, isIdle)
    const [wanted, setWanted] = useState(false)
    if (props.now && !wanted) setWanted(true)

    const [Feature, setFeature] = useState(() => loaded)
    const [attempt, setAttempt] = useState(0)
    const [failed, setFailed] = useState(false)
    const start = reached || wanted || props.now === true

    useEffect(() => {
      if (!start || Feature !== undefined) return

      let live = true

      load().then(
        (component) => {
          loaded = component
          if (live) setFeature(() => component)
        },
        () => {
          if (live) setFailed(true)
        }
      )

      return () => {
        live = false
      }
    }, [start, Feature, attempt])

    if (Feature !== undefined) return <Feature {...props} />

    return (
      <>
        {standIn(props)}
        {failed && (
          <LoadFailure
            onRetry={() => {
              setFailed(false)
              setAttempt(attempt + 1)
            }}
          />
        )}
      </>
    )
  }
}
