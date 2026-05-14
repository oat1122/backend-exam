import { Check, ChevronsUpDown } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useClassroomList } from "@/features/classroom/queries"
import { useSchoolList } from "@/features/school/queries"
import { cn } from "@/lib/utils"

type Props = {
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
}

// Multi-select for classrooms grouped by school. Renders inside a Popover
// with a cmdk-powered search input. Backed by useSchoolList + useClassroomList
// so cache is shared with other pages.
export function ClassroomMultiSelect({ value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false)

  const { data: schoolsData } = useSchoolList()
  const { data: classroomsData, isLoading } = useClassroomList()
  const schools = schoolsData?.items ?? []

  // Group classrooms by school id, preserving order from the schools list.
  // Depend on `classroomsData` (stable react-query reference) — `items ?? []`
  // would be a new array each render and invalidate the memo.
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

  const selectedSet = useMemo(() => new Set(value), [value])

  const toggle = (id: string) => {
    if (selectedSet.has(id)) onChange(value.filter((v) => v !== id))
    else onChange([...value, id])
  }

  const label =
    value.length === 0
      ? isLoading
        ? "Loading classrooms…"
        : "Select classrooms"
      : `${value.length} classroom${value.length === 1 ? "" : "s"} selected`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          disabled={disabled || isLoading}
          className="w-full justify-between"
        >
          <span className={cn(value.length === 0 && "text-muted-foreground")}>{label}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder="Search by school or room…" />
          <CommandList>
            <CommandEmpty>No classroom found.</CommandEmpty>
            {schools.map((school) => {
              const items = grouped.get(school.id)
              if (!items || items.length === 0) return null
              return (
                <CommandGroup
                  key={school.id}
                  heading={`${school.abbreviation} — ${school.name}`}
                >
                  {items.map((c) => {
                    const checked = selectedSet.has(c.id)
                    return (
                      <CommandItem
                        key={c.id}
                        value={`${school.name} ${school.abbreviation} year ${c.year} room ${c.room}`}
                        onSelect={() => toggle(c.id)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            checked ? "opacity-100" : "opacity-0",
                          )}
                        />
                        Year {c.year} / Room {c.room}
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

// Read-only chips showing selected classrooms, grouped by school. Useful for
// confirmation context outside the popover.
export function SelectedClassroomChips({
  classroomIds,
}: {
  classroomIds: string[]
}) {
  const { data: schoolsData } = useSchoolList()
  const { data: classroomsData } = useClassroomList()
  const schoolMap = useMemo(
    () => new Map((schoolsData?.items ?? []).map((s) => [s.id, s])),
    [schoolsData],
  )
  const selected = useMemo(() => {
    const idSet = new Set(classroomIds)
    return (classroomsData?.items ?? []).filter((c) => idSet.has(c.id))
  }, [classroomsData, classroomIds])

  if (selected.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1.5">
      {selected.map((c) => {
        const school = schoolMap.get(c.school)
        return (
          <span
            key={c.id}
            className="bg-secondary text-secondary-foreground inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs"
          >
            <span className="font-medium">{school?.abbreviation ?? "—"}</span>
            <span className="text-muted-foreground">·</span>
            <span>
              Y{c.year}/R{c.room}
            </span>
          </span>
        )
      })}
    </div>
  )
}
