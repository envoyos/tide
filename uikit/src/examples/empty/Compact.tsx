import { useCallback, useMemo, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { FileTextIcon, SearchIcon } from "@envoyos/tide-ui/icons"
import { InputClear, InputGroup, InputGroupInput, InputIcon } from "@envoyos/tide-ui/input"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"

const FILES = [
  "Annual report 2025.pdf",
  "Board deck, March.key",
  "Customer interviews.docx",
  "Hiring plan.xlsx",
  "Roadmap.md"
] as const

export default function Compact() {
  const [query, setQuery] = useState("quarterly report")
  const search = useRef<HTMLInputElement>(null)
  // Clear search leaves with the empty state, so focus goes back to the search field.
  const clear = useCallback(() => {
    setQuery("")
    search.current?.focus()
  }, [])
  const matches = FILES.filter((file) => file.toLowerCase().includes(query.trim().toLowerCase()))
  const action = useMemo(
    () => (
      <Button variant="secondary" onClick={clear}>
        Clear search
      </Button>
    ),
    [clear]
  )
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <InputGroup>
        <InputIcon>
          <SearchIcon />
        </InputIcon>
        <InputGroupInput
          ref={search}
          value={query}
          onValueChange={setQuery}
          placeholder="Search files"
          aria-label="Search files"
        />
        <InputClear />
      </InputGroup>
      {matches.length === 0 ?
        (
          <Empty
            title="No matches"
            description={`Nothing matches "${query.trim()}". Try a different name or a shorter phrase.`}
            actions={action}
            className="w-full rounded-2xl bg-bg-2 py-8 shadow-hairline"
          />
        ) :
        (
          <ItemGroup className="rounded-2xl">
            {matches.map((file) => (
              <Item
                key={file}
                media={<FileTextIcon aria-hidden="true" className="size-4 text-icon" />}
                title={file}
              />
            ))}
          </ItemGroup>
        )}
    </div>
  )
}
