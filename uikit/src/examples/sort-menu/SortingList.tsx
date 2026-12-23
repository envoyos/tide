import { useCallback, useState } from "react"

import { SortMenu } from "@envoyos/tide-ui/sort-menu"

type Order = "expiring" | "newest" | "oldest"

const ORDERS: ReadonlyArray<readonly [Order, string]> = [
  ["expiring", "Expiring soonest"],
  ["newest", "Newest first"],
  ["oldest", "Oldest first"]
]

export default function SortingList() {
  const [order, setOrder] = useState<Order>("expiring")
  const change = useCallback((next: Order) => setOrder(next), [])
  return <SortMenu orders={ORDERS} value={order} onValueChange={change} label="Sort suggestions" />
}
