/**
 * Overview's table of the range's posts that reached furthest.
 * @stability unstable
 * @since 0.0.1
 */
import { useTablePreferences } from "@envoyos/react/TablePreferences"
import { DataTable, dataTableColumns } from "@envoyos/tide-ui/data-table"
import { numbers } from "@envoyos/tide-ui/format"
import { compactCount } from "@envoyos/tide-ui/tide/figure"
import { Link } from "@tanstack/react-router"
import { useMemo } from "react"

import type { TopPost } from "../model/growth.ts"

function PostTitle({ row }: { readonly row: TopPost }) {
  const params = useMemo(() => ({ postId: row.id }), [row.id])
  const text = row.text === "" ? "A post with media" : row.text
  return (
    <Link
      to="/growth/posts/$postId"
      params={params}
      title={text}
      // Focus shows the whole text: a keyboard has no hover to read the tooltip.
      className="block max-w-[420px] truncate rounded-sm font-medium text-fg decoration-fg-faint underline-offset-2 focus-ring hover:underline focus-visible:whitespace-normal"
    >
      {text}
    </Link>
  )
}

const Count = ({ value }: { readonly value: number }) => <span className="tabular">{compactCount(value)}</span>

const helper = dataTableColumns<TopPost>()
const getRowId = (row: TopPost) => row.id
const INITIAL_SORT = [{ id: "impressions", desc: true }] as const

const COLUMNS = helper.columns([
  helper.accessor("text", {
    header: "Post",
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => <PostTitle row={row.original} />
  }),
  helper.accessor("impressions", {
    header: "Impressions",
    sortFn: "basic",
    enableHiding: false,
    cell: ({ getValue }) => <Count value={getValue()} />
  }),
  helper.accessor("likes", {
    header: "Likes",
    sortFn: "basic",
    enableHiding: false,
    cell: ({ getValue }) => <Count value={getValue()} />
  }),
  helper.accessor("replies", {
    header: "Replies",
    sortFn: "basic",
    enableHiding: false,
    cell: ({ getValue }) => <Count value={getValue()} />
  }),
  helper.accessor("reposts", {
    header: "Reposts",
    sortFn: "basic",
    enableHiding: false,
    cell: ({ getValue }) => <Count value={getValue()} />
  }),
  helper.accessor((row) => row.rate ?? -1, {
    id: "rate",
    header: "Engagement rate",
    sortFn: "basic",
    enableHiding: false,
    cell: ({ getValue }) =>
      getValue() < 0 ?
        <span className="text-fg-subtle">–</span> :
        <span className="tabular">{numbers.percent(getValue())}</span>
  })
])

/**
 * The range's posts that reached furthest, each column sorting; a post opens its story in Results.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TopPostsTable({ rows }: { readonly rows: ReadonlyArray<TopPost> }) {
  const preferences = useTablePreferences("growth.topPosts")
  return (
    <DataTable
      preferences={preferences}
      data={rows}
      columns={COLUMNS}
      getRowId={getRowId}
      label="Top posts"
      searchable={false}
      initialSorting={INITIAL_SORT}
      pageSize={10}
    />
  )
}
