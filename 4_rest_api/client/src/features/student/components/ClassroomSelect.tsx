import { useMemo } from "react"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useClassroomList } from "@/features/classroom/queries"
import { useSchoolList } from "@/features/school/queries"

type Props = {
  value: string
  onChange: (next: string) => void
  disabled?: boolean
  placeholder?: string
}

// Grouped Select for picking a single classroom. Options group by school
// using Radix SelectGroup + SelectLabel.
export function ClassroomSelect({
  value,
  onChange,
  disabled,
  placeholder = "Select a classroom",
}: Props) {
  const { data: schoolsData, isLoading: schoolsLoading } = useSchoolList()
  const { data: classroomsData, isLoading: classroomsLoading } = useClassroomList()

  const schools = schoolsData?.items ?? []

  // Group by `classroomsData` reference (not the spread array, which is a new
  // identity each render and would invalidate the memo).
  const grouped = useMemo(() => {
    const classrooms = classroomsData?.items ?? []
    const map = new Map<string, typeof classrooms>()
    for (const c of classrooms) {
      const arr = map.get(c.school) ?? []
      arr.push(c)
      map.set(c.school, arr)
    }
    return map
  }, [classroomsData])

  const loading = schoolsLoading || classroomsLoading

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled || loading}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={loading ? "Loading…" : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {schools.map((school) => {
          const items = grouped.get(school.id)
          if (!items || items.length === 0) return null
          return (
            <SelectGroup key={school.id}>
              <SelectLabel>
                {school.abbreviation} — {school.name}
              </SelectLabel>
              {items.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  Year {c.year} / Room {c.room}
                </SelectItem>
              ))}
            </SelectGroup>
          )
        })}
      </SelectContent>
    </Select>
  )
}
