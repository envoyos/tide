/**
 * The signed-in app's frame around every screen.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomMount, useAtomValue } from "@effect/atom-react/Hooks"
import { Outlet } from "@tanstack/react-router"
import type * as Atom from "effect/reactivity/Atom"
import { type MouseEvent, type ReactNode, useCallback, useRef, useState } from "react"

import { deferred, idle } from "../../../components/Deferred.tsx"
import { useSendKeptDones } from "../../../hooks/useWaitingDone.ts"
import { liveEventAtom } from "../../../lib/live.ts"
import { MentionPeopleSource } from "../../../providers/MentionPeople.tsx"
import { BottomTabs } from "../components/BottomTabs.tsx"
import type { PaletteLink } from "../components/CommandPalette.tsx"
import { Sidebar } from "../components/Sidebar.tsx"
import { SignedIn } from "../components/SignedIn.tsx"

const CommandPalette = deferred(() =>
  import("../components/CommandPalette.tsx").then((module) => module.CommandPalette)
)

// None of these show on the first paint: each loads once the browser is idle, the menu sooner when it opens.
const ConnectionNote = idle(() => import("../components/ConnectionNote.tsx").then((module) => module.ConnectionNote))
const MenuSheet = idle(() => import("../components/MenuSheet.tsx").then((module) => module.MenuSheet))
const ShellHotkeys = idle(() => import("../components/ShellHotkeys.tsx").then((module) => module.ShellHotkeys))
const GoToShortcuts = idle(() => import("../components/GoToShortcuts.tsx").then((module) => module.GoToShortcuts))

interface ShellProps {
  /** How many suggestions wait, from the route, which owns Home's data; read only once someone is signed in. */
  readonly waitingCountAtom: Atom.Atom<number | undefined>
  /** Settings' sections, for the palette. */
  readonly links: ReadonlyArray<PaletteLink>
  /** The Ask tide sheet, mounted once for every screen; it opens through the shared `askSheetAtom`. */
  readonly ask: ReactNode
}

/**
 * Shows the signed-in frame around the current route: the sidebar, the phone's tab bar and menu, the command palette
 * and the live connection note. Renders only for a signed-in user, through `SignedIn`. The palette loads on first open
 * and the other extras once the browser is idle.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function AppShell(props: ShellProps) {
  const frame = useCallback(() => <Frame {...props} />, [props])

  return <SignedIn>{frame}</SignedIn>
}

function Frame({ waitingCountAtom, links, ask }: ShellProps) {
  const [menu, setMenu] = useState(false)
  const showMenu = useCallback(() => setMenu(true), [])
  const closeMenu = useCallback(() => setMenu(false), [])

  const waitingCount = useAtomValue(waitingCountAtom)
  const [searching, setSearching] = useState(false)
  const search = useCallback(() => {
    setMenu(false)
    setSearching(true)
  }, [])
  const toggleSearch = useCallback(() => setSearching((value) => !value), [])

  const [loaded, setLoaded] = useState(false)
  if (searching && !loaded) setLoaded(true)

  useAtomMount(liveEventAtom)
  useSendKeptDones()

  const main = useRef<HTMLElement>(null)
  // Focus, not only scroll, so the next Tab starts inside the page; the hash would also add a history entry.
  const skipToMain = useCallback((event: MouseEvent) => {
    event.preventDefault()
    main.current?.focus()
  }, [])

  return (
    <div className="flex min-h-dvh bg-bg">
      <a
        href="#main"
        onClick={skipToMain}
        className="sr-only rounded-full bg-bg text-[15px] font-medium text-fg shadow-raised focus-ring focus:not-sr-only focus:px-4 focus:py-2 focus:fixed focus:start-3 focus:top-[calc(env(safe-area-inset-top)+0.75rem)] focus:z-50"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 overflow-y-auto border-e border-divider [scrollbar-width:thin] md:block lg:w-[252px]">
        <Sidebar waitingCount={waitingCount} onSearch={search} />
      </aside>
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        className="flex min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)] outline-none"
      >
        <div className="sticky top-0 z-30">
          <ConnectionNote />
        </div>
        <MentionPeopleSource>
          <Outlet />
        </MentionPeopleSource>
      </main>
      <BottomTabs waitingCount={waitingCount} onMenu={showMenu} />
      <MenuSheet
        now={menu}
        open={menu}
        onOpenChange={setMenu}
        waitingCount={waitingCount}
        onSearch={search}
        onNavigate={closeMenu}
      />
      {loaded && <CommandPalette open={searching} onOpenChange={setSearching} links={links} />}
      <ShellHotkeys searching={searching} onToggle={toggleSearch} onSearch={search} />
      <GoToShortcuts />
      {ask}
    </div>
  )
}
