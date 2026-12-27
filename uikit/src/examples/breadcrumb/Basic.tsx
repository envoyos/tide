import { Fragment, type MouseEvent, useCallback, useEffect, useRef, useState } from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@envoyos/tide-ui/breadcrumb"
import { ChevronRightIcon, FileTextIcon, FolderIcon, HouseIcon } from "@envoyos/tide-ui/icons"
import { ItemGroup } from "@envoyos/tide-ui/item"

interface Folder {
  readonly name: string
  readonly children?: ReadonlyArray<Folder>
}

const ROOT: Folder = {
  name: "Projects",
  children: [
    {
      name: "Website",
      children: [{ name: "Pages", children: [{ name: "Pricing" }, { name: "Changelog" }] }, { name: "Settings" }]
    },
    { name: "Mobile app", children: [{ name: "Releases" }, { name: "Settings" }] },
    { name: "Design system", children: [{ name: "Tokens" }, { name: "Components" }] }
  ]
}

function Crumb({ folder, depth, onOpen }: {
  readonly folder: Folder
  readonly depth: number
  readonly onOpen: (depth: number) => void
}) {
  // The demo moves up in place; in an app, the href (or your router's link) does.
  const open = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    onOpen(depth)
  }, [depth, onOpen])
  return (
    <BreadcrumbLink href="#basic" onClick={open} className="inline-flex items-center gap-1.5">
      {depth === 0 ? <HouseIcon aria-hidden="true" className="size-3.5" /> : null}
      {folder.name}
    </BreadcrumbLink>
  )
}

function FolderRow({ folder, onEnter }: { readonly folder: Folder; readonly onEnter: (folder: Folder) => void }) {
  const enter = useCallback(() => onEnter(folder), [folder, onEnter])
  const count = folder.children?.length ?? 0
  return (
    <button
      type="button"
      onClick={enter}
      disabled={count === 0}
      className="flex h-11 w-full items-center gap-3 px-4 text-start text-sm font-medium outline-none hover:bg-hover focus-visible:shadow-[inset_0_0_0_2px_var(--color-focus)] disabled:hover:bg-transparent"
    >
      {count === 0 ?
        <FileTextIcon aria-hidden="true" className="size-4 text-icon" /> :
        <FolderIcon aria-hidden="true" className="size-4 text-icon" />}
      {folder.name}
      {count === 0 ?
        null :
        (
          <span className="ms-auto flex items-center gap-1 text-[13px] font-normal text-fg-subtle">
            {count} items
            <ChevronRightIcon aria-hidden="true" className="size-3.5" />
          </span>
        )}
    </button>
  )
}

export default function Basic() {
  const [trail, setTrail] = useState<ReadonlyArray<Folder>>(() => {
    const website = ROOT.children?.[0]
    return website ? [ROOT, website] : [ROOT]
  })
  // The pressed crumb or row unmounts when the trail changes, so focus would fall to the body. The new current crumb
  // takes it instead, and screen readers hear where they are.
  const page = useRef<HTMLSpanElement>(null)
  const moved = useRef(false)
  const openDepth = useCallback((depth: number) => {
    moved.current = true
    setTrail((current) => current.slice(0, depth + 1))
  }, [])
  const enter = useCallback((folder: Folder) => {
    moved.current = true
    setTrail((current) => [...current, folder])
  }, [])
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    page.current?.focus()
  }, [trail])
  const here = trail.at(-1) ?? ROOT

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-3">
      <Breadcrumb>
        <BreadcrumbList>
          {trail.map((folder, depth) => (
            <Fragment key={trail.slice(0, depth + 1).map((level) => level.name).join("/")}>
              {depth > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {depth === trail.length - 1 ?
                  (
                    <BreadcrumbPage ref={page} tabIndex={-1} className="rounded-xs outline-none focus-ring">
                      {folder.name}
                    </BreadcrumbPage>
                  ) :
                  <Crumb folder={folder} depth={depth} onOpen={openDepth} />}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <ItemGroup>
        {(here.children ?? []).map((folder) => <FolderRow key={folder.name} folder={folder} onEnter={enter} />)}
      </ItemGroup>
    </div>
  )
}
