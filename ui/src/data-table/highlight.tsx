import { createContext, use } from "react"

/** The table's search, for the cells that show what it matched. */
export const QueryContext = createContext("")

/** Bolds the part of `text` that matches the table's search. */
export function Highlight({ text }: { readonly text: string }) {
  const query = use(QueryContext).trim().toLowerCase()
  if (!query) {
    return text
  }
  const at = text.toLowerCase().indexOf(query)
  if (at === -1) {
    return text
  }
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[4px] bg-accent-100 px-px text-accent-800">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  )
}
