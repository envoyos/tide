import { useCallback, useSyncExternalStore } from "react"

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"

import { cn } from "./lib/cn.ts"
import { ACCENT_STORAGE_KEY, DARK_QUERY, THEME_STORAGE_KEY } from "./lib/theme-boot.ts"
import { SegmentedControl, SegmentedControlItem } from "./segmented-control.tsx"

export type ThemePreference = "light" | "dark" | "system"

const listeners = new Set<() => void>()

let accountTheme = false
// A choice storage refused to keep, for this page only.
let pagePreference: ThemePreference | undefined
// A choice shown before its binding's value catches up.
let optimistic: ThemePreference | undefined
let binding: { readonly value: ThemePreference; readonly change: (value: string) => void } | undefined
let detach: (() => void) | undefined

const isPreference = (value: unknown): value is ThemePreference =>
  value === "light" || value === "dark" || value === "system"

/**
 * Let a stored setting own the preference, such as the account's theme. Until the returned function runs, the theme
 * reads `value` and choices call `change` instead of writing local storage. The value is also cached in local storage,
 * so the boot script paints it on the next load before the account arrives. A `change` that throws reverts the theme.
 * @stability unstable
 */
export function bindTheme(value: string, change: (value: string) => void) {
  const bound = isPreference(value) ? value : "system"
  binding = { value: bound, change }
  optimistic = undefined

  try {
    localStorage.setItem(THEME_STORAGE_KEY, bound)
  } catch {
    // Without storage the next load falls back to the default theme.
  }

  notify()

  return () => {
    binding = undefined
  }
}

/**
 * Show the account's accent, a swatch name such as "pink". It is also cached in local storage, so the boot script paints
 * it on the next load before the account arrives.
 * @stability unstable
 */
export function showAccent(accent: string) {
  document.documentElement.dataset.accent = accent

  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, accent)
  } catch {
    // Without storage the next load starts blue.
  }
}

function readStored(): ThemePreference | undefined {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)

    return isPreference(stored) ? stored : undefined
  } catch {
    // Storage can be blocked in private windows and sandboxed previews.
    return undefined
  }
}

function readPreference(): ThemePreference {
  if (optimistic) return optimistic
  if (binding) return binding.value
  if (pagePreference) return pagePreference

  const configured = document.documentElement.dataset.defaultTheme

  return readStored() ?? (configured === "dark" || configured === "light" ? configured : "system")
}

function prefersDark(): boolean {
  return typeof matchMedia === "function" && matchMedia(DARK_QUERY).matches
}

function resolve(preference: ThemePreference): "light" | "dark" {
  return preference === "dark" || (preference === "system" && prefersDark()) ? "dark" : "light"
}

function applyTheme(preference: ThemePreference): void {
  const dark = resolve(preference) === "dark"
  const root = document.documentElement
  if (root.classList.contains("dark") === dark) return

  // Surface and text transitions would otherwise cross at different speeds.
  root.classList.add("switching-theme")
  root.classList.toggle("dark", dark)
  root.style.colorScheme = dark ? "dark" : "light"
  void getComputedStyle(root).colorScheme
  root.classList.remove("switching-theme")
}

function notify(): void {
  applyTheme(readPreference())
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)

  if (!detach) {
    const media = matchMedia(DARK_QUERY)
    // The OS switching themes matters only while following the system.
    media.addEventListener("change", notify)
    window.addEventListener("storage", notify)
    detach = () => {
      media.removeEventListener("change", notify)
      window.removeEventListener("storage", notify)
    }
  }

  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return

    detach?.()
    detach = undefined
  }
}

function setPreference(next: ThemePreference): void {
  if (binding) {
    optimistic = next
    notify()

    try {
      binding.change(next)
    } catch (error) {
      optimistic = undefined
      notify()
      throw error
    }

    return
  }
  if (accountTheme) return

  try {
    localStorage.setItem(THEME_STORAGE_KEY, next)
    pagePreference = undefined
  } catch {
    pagePreference = next
  }
  notify()
}

function resolvedSnapshot(): string {
  const preference = readPreference()

  return `${preference}:${resolve(preference)}`
}

/** The stored preference, the theme actually showing, and a setter that persists and applies it. */
export function useTheme(): {
  readonly preference: ThemePreference
  readonly resolved: "light" | "dark"
  readonly setPreference: (preference: ThemePreference) => void
} {
  const snapshot = useSyncExternalStore(subscribe, resolvedSnapshot, () => "system:light")
  const [preference, resolved] = snapshot.split(":") as [ThemePreference, "light" | "dark"]

  return { preference, resolved, setPreference }
}

const OPTIONS = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
  { value: "system", label: "Match system", Icon: MonitorIcon }
] as const

/** Light, dark or follow the system, as a segmented control. */
export function ThemeSwitch({ className, labels = false }: { readonly className?: string; readonly labels?: boolean }) {
  const { preference, setPreference } = useTheme()
  const change = useCallback(
    (value: unknown) => {
      if (value === "light" || value === "dark" || value === "system") setPreference(value)
    },
    [setPreference]
  )
  return (
    <SegmentedControl
      size="sm"
      block
      value={preference}
      onValueChange={change}
      aria-label="Theme"
      className={cn(className)}
    >
      {OPTIONS.map(({ value, label, Icon }) => (
        <SegmentedControlItem key={value} value={value} aria-label={label}>
          <Icon aria-hidden="true" />
          {labels ? label : null}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

/**
 * Apply the theme before mounting controls, so their first transition starts on the right surface. With `"account"`,
 * choices made before a binding arrives are ignored, and the cached account theme shows meanwhile.
 * @stability unstable
 */
export function initializeTheme(source: "account" | "local" = "local") {
  accountTheme = source === "account"
  applyTheme(readPreference())
  if (accountTheme) return
  try {
    document.documentElement.dataset.accent = localStorage.getItem(ACCENT_STORAGE_KEY) || "blue"
  } catch {
    document.documentElement.dataset.accent = "blue"
  }
}
