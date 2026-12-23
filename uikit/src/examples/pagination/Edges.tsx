import { Pagination } from "@envoyos/tide-ui/pagination"

export default function Edges() {
  return (
    <div className="flex flex-col items-center gap-4">
      <Pagination pageCount={240} defaultPage={240} />
      <Pagination pageCount={1} />
    </div>
  )
}
