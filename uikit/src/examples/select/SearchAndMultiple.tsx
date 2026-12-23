import { Select, SelectContent, SelectEmpty, SelectItem, SelectSearch, SelectTrigger } from "@envoyos/tide-ui/select"

const DEPARTMENTS = [
  "Design",
  "Engineering",
  "Marketing",
  "Product",
  "Support",
  "Sales",
  "Finance",
  "Operations",
  "Security",
  "Research",
  "Legal",
  "People"
] as const

const DEFAULT_DEPARTMENTS = ["Design", "Engineering"]

export default function SearchAndMultiple() {
  return (
    <Select multiple defaultValue={DEFAULT_DEPARTMENTS}>
      <SelectTrigger aria-label="Departments" className="w-72" />
      <SelectContent>
        <SelectSearch placeholder="Find a department" />
        <SelectEmpty>No departments match</SelectEmpty>
        {DEPARTMENTS.map((department) => (
          <SelectItem key={department} value={department} label={department}>
            {department}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
